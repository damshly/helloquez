package domain

import (
	"testing"
	"time"
)

func TestStreak(t *testing.T) {
	today := time.Date(2026, 11, 2, 12, 0, 0, 0, time.UTC)
	cases := []struct {
		name    string
		dates   []string
		current int
		longest int
	}{
		{"empty", nil, 0, 0},
		{"three days", []string{"2026-10-31", "2026-11-01", "2026-11-02"}, 3, 3},
		{"yesterday is alive", []string{"2026-10-31", "2026-11-01"}, 2, 2},
		{"gap breaks current", []string{"2026-10-31", "2026-10-29", "2026-10-30"}, 0, 3},
		{"same day once", []string{"2026-11-02", "2026-11-02", "2026-11-02"}, 1, 1},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := CalculateStreak(tc.dates, today)
			if got.Current != tc.current || got.Longest != tc.longest {
				t.Fatalf("got current=%d longest=%d want current=%d longest=%d", got.Current, got.Longest, tc.current, tc.longest)
			}
		})
	}
}

func TestStreakAcrossDST(t *testing.T) {
	// Europe/Berlin spring-forward day is 2026-03-29 (23 hours).
	loc, err := time.LoadLocation("Europe/Berlin")
	if err != nil {
		t.Skip("time zone database unavailable")
	}
	dates := []string{"2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30", "2026-03-31"}
	now := time.Date(2026, 3, 31, 12, 0, 0, 0, loc)
	got := CalculateStreak(dates, now)
	if got.Current != 5 || got.Longest != 5 {
		t.Fatalf("DST streak got %+v", got)
	}
}
