package domain

import "testing"

func TestAccuracy(t *testing.T) {
	cases := []struct {
		correct, total int
		want           float64
	}{
		{4, 8, 0.5},
		{0, 8, 0},
		{8, 8, 1},
		{0, 0, 0},
		{3, 0, 0},
		{9, 8, 1},
		{-1, 8, 0},
	}
	for _, tc := range cases {
		if got := CalculateAccuracy(tc.correct, tc.total); got != tc.want {
			t.Fatalf("CalculateAccuracy(%d,%d)=%v want %v", tc.correct, tc.total, got, tc.want)
		}
	}
}

func TestAccuracyBonusBoundaries(t *testing.T) {
	cases := []struct {
		correct, total, want int
	}{
		{10, 10, 25},
		{9, 10, 15},
		{8, 10, 15},
		{7, 10, 5},
		{5, 10, 5},
		{4, 10, 0},
		{49, 100, 0},
		{50, 100, 5},
		{79, 100, 5},
		{80, 100, 15},
		{99, 100, 15},
		{100, 100, 25},
		{0, 0, 0},
	}
	for _, tc := range cases {
		if got := AccuracyBonus(tc.correct, tc.total); got != tc.want {
			t.Fatalf("AccuracyBonus(%d,%d)=%d want %d", tc.correct, tc.total, got, tc.want)
		}
	}
}

func TestXP(t *testing.T) {
	cases := []struct {
		correct, total, want int
	}{
		{8, 10, 65},
		{10, 10, 85},
		{0, 10, 10},
		{0, 0, 10},
		{4, 4, 55},
		{-2, 4, 10},
		{9, 4, 55},
	}
	for _, tc := range cases {
		if got := CalculateXP(tc.correct, tc.total); got != tc.want {
			t.Fatalf("CalculateXP(%d,%d)=%d want %d", tc.correct, tc.total, got, tc.want)
		}
	}
}

func TestBonusLabels(t *testing.T) {
	if got := BonusTierLabel(10, 10); got != "Perfect run" {
		t.Fatalf("unexpected label %q", got)
	}
	if got := BonusTierLabel(8, 10); got != "Great run" {
		t.Fatalf("unexpected label %q", got)
	}
	if got := BonusTierLabel(5, 10); got != "Halfway there" {
		t.Fatalf("unexpected label %q", got)
	}
	if got := BonusTierLabel(1, 10); got != "Keep going" {
		t.Fatalf("unexpected label %q", got)
	}
}
