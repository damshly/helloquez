package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"helloquez/api/internal/domain"
	"helloquez/api/internal/platform"
)

type errorBody struct {
	Code    string                `json:"code"`
	Message string                `json:"message"`
	Fields  []platform.FieldError `json:"fields,omitempty"`
	Issues  []domain.Issue        `json:"issues,omitempty"`
}

type errorEnvelope struct {
	Error errorBody `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if payload != nil {
		_ = json.NewEncoder(w).Encode(payload)
	}
}

func writeError(w http.ResponseWriter, r *http.Request, err error, logger *slog.Logger) {
	appErr, ok := platform.AsAppError(err)
	if !ok {
		if !errors.Is(err, http.ErrAbortHandler) {
			logger.Error("request failed", "error", err, "request_id", requestIDFrom(r.Context()))
		}
		appErr = platform.NewError(http.StatusInternalServerError, "internal_error", "Something went wrong. Try again.")
	}
	writeJSON(w, appErr.Status, errorEnvelope{Error: errorBody{
		Code:    appErr.Code,
		Message: appErr.Message,
		Fields:  appErr.Fields,
	}})
}

func writeValidationIssues(w http.ResponseWriter, message string, issues []domain.Issue) {
	writeJSON(w, http.StatusUnprocessableEntity, errorEnvelope{Error: errorBody{
		Code:    "invalid_quiz",
		Message: message,
		Issues:  issues,
	}})
}

func decodeJSON(w http.ResponseWriter, r *http.Request, target any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		return platform.BadRequest("invalid_json", "The request body is not valid JSON: "+err.Error())
	}
	return nil
}
