package httpapi

import (
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"

	"helloquez/api/internal/platform"
	"helloquez/api/internal/play"
)

type startAttemptRequest struct {
	QuizID          string     `json:"quiz_id"`
	ClientAttemptID string     `json:"client_attempt_id"`
	ClientCreatedAt *time.Time `json:"client_created_at"`
}

type submitAnswerRequest struct {
	OptionID *string `json:"option_id"`
	Answer   *bool   `json:"answer"`
}

func (s *Server) handleStartAttempt(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	var body startAttemptRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	quizID, err := uuid.Parse(body.QuizID)
	if err != nil {
		writeError(w, r, platform.BadRequest("invalid_id", "quiz_id is not valid."), s.logger)
		return
	}
	clientAttemptID, err := optionalUUID(body.ClientAttemptID)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	state, err := s.play.Start(r.Context(), play.StartInput{
		UserID:          p.user.ID,
		QuizID:          quizID,
		ClientAttemptID: clientAttemptID,
		ClientCreatedAt: body.ClientCreatedAt,
	})
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, state)
}

func (s *Server) handleGetAttempt(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	attemptID, err := pathUUID(r, "attemptID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	state, err := s.play.GetState(r.Context(), p.user.ID, attemptID)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, state)
}

func (s *Server) handleSubmitAnswer(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	attemptID, err := pathUUID(r, "attemptID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	questionID, err := pathUUID(r, "questionID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	var body submitAnswerRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	var optionID *uuid.UUID
	if body.OptionID != nil {
		parsed, parseErr := uuid.Parse(*body.OptionID)
		if parseErr != nil {
			writeError(w, r, platform.BadRequest("invalid_selection", "Choose one of the offered options."), s.logger)
			return
		}
		optionID = &parsed
	}
	feedback, err := s.play.SubmitAnswer(r.Context(), p.user.ID, attemptID, questionID, optionID, body.Answer)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"feedback": feedback})
}

func (s *Server) handleCompleteAttempt(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	attemptID, err := pathUUID(r, "attemptID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	attempt, err := s.play.Complete(r.Context(), p.user.ID, attemptID)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"attempt": attempt})
}

func (s *Server) handleAbandonAttempt(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	attemptID, err := pathUUID(r, "attemptID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	if err := s.play.Abandon(r.Context(), p.user.ID, attemptID); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleReviewAttempt(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	attemptID, err := pathUUID(r, "attemptID")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	review, err := s.play.Review(r.Context(), p.user.ID, attemptID)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, review)
}

func (s *Server) handleListAttempts(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	limit := int32(20)
	if raw := r.URL.Query().Get("limit"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil {
			writeError(w, r, platform.BadRequest("invalid_limit", "limit must be a number."), s.logger)
			return
		}
		limit = int32(parsed)
	}
	items, err := s.play.History(r.Context(), p.user.ID, limit)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"attempts": items})
}
