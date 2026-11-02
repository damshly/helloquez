package domain

import (
	"strings"
	"testing"
)

const validDocument = `{
  "schemaVersion": 1,
  "title": "Fixture",
  "description": "A valid document",
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice",
      "prompt": "Pick one",
      "options": [
        {"id": "a", "text": "A"},
        {"id": "b", "text": "B"}
      ],
      "correctOptionId": "b",
      "explanation": "B is correct."
    },
    {
      "id": "q2",
      "type": "true_false",
      "prompt": "This is true",
      "correctAnswer": true
    }
  ]
}`

func TestValidDocument(t *testing.T) {
	result := ParseQuizJSON(validDocument)
	if !result.OK() {
		t.Fatalf("expected valid document, got %+v", result.Issues)
	}
	if result.Quiz.Title != "Fixture" || len(result.Quiz.Questions) != 2 {
		t.Fatalf("unexpected quiz: %+v", result.Quiz)
	}
	if result.Quiz.Questions[0].CorrectOptionID == nil || *result.Quiz.Questions[0].CorrectOptionID != "b" {
		t.Fatalf("correct option missing")
	}
	if result.Quiz.Questions[1].CorrectAnswer == nil || !*result.Quiz.Questions[1].CorrectAnswer {
		t.Fatalf("correct answer missing")
	}
	summary := SummarizeQuiz(*result.Quiz)
	if summary.QuestionCount != 2 || summary.MultipleChoiceCount != 1 || summary.TrueFalseCount != 1 || summary.OptionCount != 2 {
		t.Fatalf("unexpected summary: %+v", summary)
	}
}

func TestUnknownKeys(t *testing.T) {
	document := `{"schemaVersion":1,"title":"X","titel":"typo","questions":[{"id":"q","type":"true_false","prompt":"P","correctAnswer":true}]}`
	result := ParseQuizJSON(document)
	if result.OK() || !hasIssue(result.Issues, "titel", "unknown_key") {
		t.Fatalf("expected unknown key issue, got %+v", result.Issues)
	}
}

func TestDuplicateQuestionID(t *testing.T) {
	document := `{"schemaVersion":1,"title":"X","questions":[
		{"id":"q","type":"true_false","prompt":"A","correctAnswer":true},
		{"id":"q","type":"true_false","prompt":"B","correctAnswer":false}
	]}`
	result := ParseQuizJSON(document)
	if result.OK() || !hasIssue(result.Issues, "questions[1].id", "duplicate") {
		t.Fatalf("expected duplicate issue, got %+v", result.Issues)
	}
}

func TestUnknownCorrectOption(t *testing.T) {
	document := `{"schemaVersion":1,"title":"X","questions":[{"id":"q","type":"multiple_choice","prompt":"P","options":[{"id":"a","text":"A"},{"id":"b","text":"B"}],"correctOptionId":"z"}]}`
	result := ParseQuizJSON(document)
	if result.OK() || !hasIssue(result.Issues, "questions[0].correctOptionId", "unknown_option") {
		t.Fatalf("expected unknown option, got %+v", result.Issues)
	}
}

func TestTrueFalseRequiresBoolean(t *testing.T) {
	document := `{"schemaVersion":1,"title":"X","questions":[{"id":"q","type":"true_false","prompt":"P","correctAnswer":"true"}]}`
	result := ParseQuizJSON(document)
	if result.OK() || !hasIssue(result.Issues, "questions[0].correctAnswer", "not_boolean") {
		t.Fatalf("expected boolean issue, got %+v", result.Issues)
	}
}

func TestEmptyAndInvalidJSON(t *testing.T) {
	if result := ParseQuizJSON("   "); result.OK() || !hasIssue(result.Issues, "$", "invalid_json") {
		t.Fatalf("expected empty document issue")
	}
	if result := ParseQuizJSON("{oops"); result.OK() || !hasIssue(result.Issues, "$", "invalid_json") {
		t.Fatalf("expected parse issue")
	}
}

func TestQuestionLimit(t *testing.T) {
	questions := make([]string, 0, 101)
	for i := 0; i < 101; i++ {
		questions = append(questions, `{"id":"q`+itoa(i)+`","type":"true_false","prompt":"P","correctAnswer":true}`)
	}
	document := `{"schemaVersion":1,"title":"X","questions":[` + strings.Join(questions, ",") + `]}`
	result := ParseQuizJSON(document)
	if result.OK() || !hasIssue(result.Issues, "questions", "too_many_questions") {
		t.Fatalf("expected question limit issue, got %d issues", len(result.Issues))
	}
}

func TestContentHash(t *testing.T) {
	first := ParseQuizJSON(validDocument)
	second := ParseQuizJSON(validDocument)
	if !first.OK() || !second.OK() {
		t.Fatal("fixture must be valid")
	}
	if ComputeContentHash(*first.Quiz) != ComputeContentHash(*second.Quiz) {
		t.Fatal("same document must produce the same hash")
	}
	changed := strings.Replace(validDocument, `"title": "Fixture"`, `"title": "Fixture 2"`, 1)
	other := ParseQuizJSON(changed)
	if !other.OK() {
		t.Fatal("changed fixture must be valid")
	}
	if ComputeContentHash(*first.Quiz) == ComputeContentHash(*other.Quiz) {
		t.Fatal("different content must produce a different hash")
	}
}

func hasIssue(issues []Issue, path, code string) bool {
	for _, issue := range issues {
		if issue.Path == path && issue.Code == code {
			return true
		}
	}
	return false
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var digits []byte
	for n > 0 {
		digits = append([]byte{byte('0' + n%10)}, digits...)
		n /= 10
	}
	return string(digits)
}
