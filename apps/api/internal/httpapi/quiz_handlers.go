package httpapi

import (
	"net/http"

	"helloquez/api/internal/quizzes"
)

type documentRequest struct {
	Document string `json:"document"`
	Mode     string `json:"mode"`
}

func (s *Server) handleListQuizzes(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	items, err := s.quizzes.List(r.Context(), p.user.ID)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"quizzes": items})
}

func (s *Server) handleGetQuiz(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	quizID, err := pathUUID(r, "quizID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	includeAnswers := r.URL.Query().Get("include") == "answers"
	detail, err := s.quizzes.Get(r.Context(), p.user.ID, quizID, includeAnswers)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, detail)
}

func (s *Server) handleValidateQuiz(w http.ResponseWriter, r *http.Request) {
	var body documentRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	summary, issues := s.quizzes.Validate(body.Document)
	if len(issues) > 0 {
		writeValidationIssues(w, "The quiz document has problems.", issues)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "summary": summary})
}

func (s *Server) handleImportQuiz(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	var body documentRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	result, issues, err := s.quizzes.Import(r.Context(), p.user.ID, body.Document, quizzes.NormalizeMode(body.Mode))
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	if len(issues) > 0 {
		writeValidationIssues(w, "The quiz document has problems.", issues)
		return
	}
	status := http.StatusCreated
	if result.Status == "duplicate" {
		status = http.StatusOK
	}
	writeJSON(w, status, result)
}

func (s *Server) handleDesignQuiz(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	var body documentRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	result, issues, err := s.quizzes.SaveDesigned(r.Context(), p.user.ID, body.Document)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	if len(issues) > 0 {
		writeValidationIssues(w, "The quiz document has problems.", issues)
		return
	}
	writeJSON(w, http.StatusCreated, result)
}

func (s *Server) handleUpdateQuiz(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	quizID, err := pathUUID(r, "quizID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	var body documentRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	result, issues, err := s.quizzes.Update(r.Context(), p.user.ID, quizID, body.Document)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	if len(issues) > 0 {
		writeValidationIssues(w, "The quiz document has problems.", issues)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleDeleteQuiz(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	quizID, err := pathUUID(r, "quizID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	if err := s.quizzes.Delete(r.Context(), p.user.ID, quizID); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
