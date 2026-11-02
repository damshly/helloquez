package httpapi

import (
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"

	"helloquez/api/internal/auth"
)

type authResponse struct {
	User         auth.User `json:"user"`
	ExpiresAt    time.Time `json:"expires_at"`
	SessionToken string    `json:"session_token,omitempty"`
}

type registerRequest struct {
	Email       string `json:"email"`
	Password    string `json:"password"`
	DisplayName string `json:"display_name"`
	Locale      string `json:"locale"`
	Timezone    string `json:"timezone"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type updateMeRequest struct {
	DisplayName string `json:"display_name"`
	Locale      string `json:"locale"`
	Timezone    string `json:"timezone"`
}

func (s *Server) handleGuest(w http.ResponseWriter, r *http.Request) {
	if p, ok := currentPrincipal(r); ok {
		writeJSON(w, http.StatusOK, authResponse{User: p.user, ExpiresAt: time.Now().Add(s.cfg.SessionTTL)})
		return
	}
	user, token, expires, err := s.auth.CreateGuest(r.Context(), r.UserAgent(), "")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	s.setSessionCookie(w, token, expires)
	response := authResponse{User: user, ExpiresAt: expires}
	if wantsMobileToken(r) {
		response.SessionToken = token
	}
	writeJSON(w, http.StatusCreated, response)
}

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var body registerRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	var currentUserID *uuid.UUID
	if p, ok := currentPrincipal(r); ok {
		id := p.user.ID
		currentUserID = &id
	}
	locale := body.Locale
	if locale == "" {
		locale = "en"
	}
	timezone := body.Timezone
	if timezone == "" {
		timezone = "UTC"
	}
	user, token, expires, err := s.auth.Register(r.Context(), currentUserID, body.Email, body.Password, body.DisplayName, locale, timezone, r.UserAgent(), "")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	s.setSessionCookie(w, token, expires)
	response := authResponse{User: user, ExpiresAt: expires}
	if wantsMobileToken(r) {
		response.SessionToken = token
	}
	writeJSON(w, http.StatusCreated, response)
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var body loginRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	user, token, expires, err := s.auth.Login(r.Context(), body.Email, body.Password, r.UserAgent(), "")
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	// If the caller was a guest, keep their completed history by moving it to
	// the account they just signed into.
	if previous, ok := currentPrincipal(r); ok && previous.user.IsGuest && previous.user.ID != user.ID {
		if _, claimErr := s.auth.ClaimGuest(r.Context(), previous.user.ID, user.ID); claimErr != nil {
			s.logger.Warn("guest claim failed", "error", claimErr)
		}
	}
	s.setSessionCookie(w, token, expires)
	response := authResponse{User: user, ExpiresAt: expires}
	if wantsMobileToken(r) {
		response.SessionToken = token
	}
	writeJSON(w, http.StatusOK, response)
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if p, ok := currentPrincipal(r); ok {
		_ = s.auth.Logout(r.Context(), p.sessionID)
	}
	s.clearSessionCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	writeJSON(w, http.StatusOK, map[string]any{"user": p.user})
}

func (s *Server) handleUpdateMe(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	var body updateMeRequest
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	user, err := s.auth.UpdateProfile(r.Context(), p.user.ID, body.DisplayName, body.Locale, body.Timezone)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

func (s *Server) setSessionCookie(w http.ResponseWriter, token string, expires time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     s.cfg.SessionCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   s.cfg.SecureCookie,
		SameSite: http.SameSiteLaxMode,
		Expires:  expires,
		MaxAge:   int(time.Until(expires).Seconds()),
	})
}

func (s *Server) clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     s.cfg.SessionCookie,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   s.cfg.SecureCookie,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
		Expires:  time.Unix(0, 0),
	})
}

func wantsMobileToken(r *http.Request) bool {
	return strings.EqualFold(strings.TrimSpace(r.Header.Get("X-Client-Kind")), "mobile")
}
