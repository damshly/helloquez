package httpapi

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"helloquez/api/internal/platform"
)

func pathUUID(r *http.Request, name string) (uuid.UUID, error) {
	value := strings.TrimSpace(chi.URLParam(r, name))
	id, err := uuid.Parse(value)
	if err != nil {
		return uuid.Nil, platform.BadRequest("invalid_id", "The resource id is not valid.")
	}
	return id, nil
}

func optionalUUID(value string) (*uuid.UUID, error) {
	value = strings.TrimSpace(value)
	if value == "" {
		return nil, nil
	}
	id, err := uuid.Parse(value)
	if err != nil {
		return nil, platform.BadRequest("invalid_id", "The resource id is not valid.")
	}
	return &id, nil
}
