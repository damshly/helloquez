package platform

import (
	"errors"
	"net/http"
)

type FieldError struct {
	Field   string `json:"field"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

type AppError struct {
	Status  int
	Code    string
	Message string
	Fields  []FieldError
}

func (e *AppError) Error() string { return e.Message }

func NewError(status int, code, message string) *AppError {
	return &AppError{Status: status, Code: code, Message: message}
}

func BadRequest(code, message string) *AppError {
	return NewError(http.StatusBadRequest, code, message)
}

func Unauthorized(message string) *AppError {
	if message == "" {
		message = "Sign in to continue."
	}
	return NewError(http.StatusUnauthorized, "unauthenticated", message)
}

func Forbidden(message string) *AppError {
	return NewError(http.StatusForbidden, "forbidden", message)
}

func NotFound(message string) *AppError {
	return NewError(http.StatusNotFound, "not_found", message)
}

func Conflict(code, message string) *AppError {
	return NewError(http.StatusConflict, code, message)
}

func WithFields(err *AppError, fields ...FieldError) *AppError {
	err.Fields = append(err.Fields, fields...)
	return err
}

func AsAppError(err error) (*AppError, bool) {
	var appErr *AppError
	if errors.As(err, &appErr) {
		return appErr, true
	}
	return nil, false
}
