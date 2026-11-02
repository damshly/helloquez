package domain

import (
	"sort"
	"time"
)

type StreakResult struct {
	Current        int    `json:"current"`
	Longest        int    `json:"longest"`
	LastActiveDate string `json:"last_active_date,omitempty"`
}

// CalculateStreak receives distinct local date keys (YYYY-MM-DD) and the
// current local day. Consecutive calendar days are compared by day index, not
// by elapsed hours, so daylight-saving transitions cannot break a streak.
func CalculateStreak(dateKeys []string, today time.Time) StreakResult {
	if len(dateKeys) == 0 {
		return StreakResult{}
	}

	seen := make(map[string]struct{}, len(dateKeys))
	unique := make([]string, 0, len(dateKeys))
	for _, key := range dateKeys {
		if key == "" {
			continue
		}
		if _, ok := seen[key]; ok {
			continue
		}
		seen[key] = struct{}{}
		unique = append(unique, key)
	}
	if len(unique) == 0 {
		return StreakResult{}
	}
	sort.Strings(unique)

	indexes := make([]int, 0, len(unique))
	for _, key := range unique {
		parsed, err := time.Parse("2006-01-02", key)
		if err != nil {
			continue
		}
		indexes = append(indexes, int(parsed.Unix()/86_400))
	}
	if len(indexes) == 0 {
		return StreakResult{}
	}
	sort.Ints(indexes)

	last := indexes[len(indexes)-1]
	todayIndex := int(time.Date(today.Year(), today.Month(), today.Day(), 0, 0, 0, 0, time.UTC).Unix() / 86_400)

	current := 0
	if last == todayIndex || last == todayIndex-1 {
		current = 1
		for i := len(indexes) - 1; i > 0; i-- {
			if indexes[i]-indexes[i-1] == 1 {
				current++
			} else {
				break
			}
		}
	}

	longest := 0
	run := 0
	for i, index := range indexes {
		if i > 0 && index-indexes[i-1] == 1 {
			run++
		} else {
			run = 1
		}
		if run > longest {
			longest = run
		}
	}

	return StreakResult{
		Current:        current,
		Longest:        longest,
		LastActiveDate: unique[len(unique)-1],
	}
}
