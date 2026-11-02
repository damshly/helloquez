package domain

// Scoring follows the HelloQuez functional reference exactly.
//
//	accuracy = correct / total              (0 when there are no questions)
//	xp       = 10 + 5*correct + bonus
//
// Bonus bands: 25 at 100%, 15 at >=80%, 5 at >=50%, 0 below 50%.
const (
	XPBase       = 10
	XPPerCorrect = 5
)

const (
	BonusPerfect = 25
	BonusHigh    = 15
	BonusMedium  = 5
	BonusLow     = 0
)

// CalculateAccuracy returns a ratio clamped to [0, 1]. A quiz with no
// questions has accuracy 0.
func CalculateAccuracy(correct, total int) float64 {
	if total <= 0 {
		return 0
	}
	ratio := float64(correct) / float64(total)
	if ratio < 0 {
		return 0
	}
	if ratio > 1 {
		return 1
	}
	return ratio
}

// AccuracyBonus uses integer maths so a value never crosses a tier boundary
// because of floating-point rounding.
func AccuracyBonus(correct, total int) int {
	if total <= 0 {
		return 0
	}
	if correct <= 0 {
		return BonusLow
	}
	if correct > total {
		return BonusPerfect
	}
	scaled := correct * 10_000
	switch {
	case scaled >= total*10_000:
		return BonusPerfect
	case scaled >= total*8_000:
		return BonusHigh
	case scaled >= total*5_000:
		return BonusMedium
	default:
		return BonusLow
	}
}

// CalculateXP is the XP granted for one completed attempt.
func CalculateXP(correct, total int) int {
	safeCorrect := correct
	if safeCorrect < 0 {
		safeCorrect = 0
	}
	if safeCorrect > total {
		safeCorrect = total
	}
	if safeCorrect < 0 {
		safeCorrect = 0
	}
	return XPBase + XPPerCorrect*safeCorrect + AccuracyBonus(safeCorrect, total)
}

// BonusTierLabel is the human label used on the results screen.
func BonusTierLabel(correct, total int) string {
	switch AccuracyBonus(correct, total) {
	case BonusPerfect:
		return "Perfect run"
	case BonusHigh:
		return "Great run"
	case BonusMedium:
		return "Halfway there"
	default:
		return "Keep going"
	}
}
