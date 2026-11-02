package httpapi

import "net/http"

func (s *Server) handleStats(w http.ResponseWriter, r *http.Request) {
	p, _ := currentPrincipal(r)
	dashboard, err := s.reporting.Dashboard(r.Context(), p.user.ID, p.user.Timezone)
	if err != nil {
		writeError(w, r, err, s.logger)
		return
	}
	writeJSON(w, http.StatusOK, dashboard)
}
