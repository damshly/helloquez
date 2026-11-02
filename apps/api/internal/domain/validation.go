package domain

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"regexp"
	"strings"
)

const (
	SupportedSchemaVersion = 1
	MaxQuestions           = 100
	MinOptionsPerQuestion  = 2
	MaxOptionsPerQuestion  = 8
	MaxTitleLength         = 120
	MaxDescriptionLength   = 1000
	MaxPromptLength        = 1000
	MaxOptionTextLength    = 300
	MaxExplanationLength   = 1000
	MaxImportBytes         = 512 * 1024
	MaxIssues              = 100
)

var idPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

var (
	rootKeys     = keySet("schemaVersion", "title", "description", "questions")
	questionKeys = keySet("id", "type", "prompt", "explanation", "options", "correctOptionId", "correctAnswer")
	optionKeys   = keySet("id", "text")
)

type Issue struct {
	Path    string `json:"path"`
	Code    string `json:"code"`
	Message string `json:"message"`
	Hint    string `json:"hint,omitempty"`
}

type ValidationResult struct {
	Quiz   *ValidatedQuiz
	Issues []Issue
}

func (r ValidationResult) OK() bool { return len(r.Issues) == 0 && r.Quiz != nil }

type issueCollector struct {
	issues    []Issue
	truncated bool
}

func (c *issueCollector) add(path, code, message string, hint ...string) {
	if len(c.issues) >= MaxIssues {
		c.truncated = true
		return
	}
	issue := Issue{Path: path, Code: code, Message: message}
	if len(hint) > 0 {
		issue.Hint = hint[0]
	}
	c.issues = append(c.issues, issue)
}

func (c *issueCollector) result() []Issue {
	issues := append([]Issue(nil), c.issues...)
	if c.truncated {
		issues = append(issues, Issue{
			Path:    "$",
			Code:    "too_many_issues",
			Message: fmt.Sprintf("Only the first %d problems are shown.", MaxIssues),
			Hint:    "Fix these problems and check the document again.",
		})
	}
	return issues
}

func keySet(keys ...string) map[string]struct{} {
	set := make(map[string]struct{}, len(keys))
	for _, key := range keys {
		set[key] = struct{}{}
	}
	return set
}

// ParseQuizJSON parses and validates raw JSON text.
func ParseQuizJSON(text string) ValidationResult {
	c := &issueCollector{}
	if strings.TrimSpace(text) == "" {
		c.add("$", "invalid_json", "The document is empty.", "Paste a quiz JSON document or upload a file.")
		return ValidationResult{Issues: c.result()}
	}
	if len([]byte(text)) > MaxImportBytes {
		c.add("$", "too_big", fmt.Sprintf("The document is larger than %d bytes.", MaxImportBytes))
		return ValidationResult{Issues: c.result()}
	}

	decoder := json.NewDecoder(strings.NewReader(text))
	decoder.UseNumber()
	var raw any
	if err := decoder.Decode(&raw); err != nil {
		c.add("$", "invalid_json", "The file is not valid JSON: "+err.Error(), "Check for a missing comma, quote or brace.")
		return ValidationResult{Issues: c.result()}
	}
	var trailing any
	if err := decoder.Decode(&trailing); err != io.EOF {
		c.add("$", "invalid_json", "The document contains more than one JSON value.")
		return ValidationResult{Issues: c.result()}
	}
	return ValidateQuizDocument(raw)
}

// ValidateQuizDocument validates an already-parsed JSON value.
func ValidateQuizDocument(raw any) ValidationResult {
	c := &issueCollector{}
	root, ok := asObject(raw)
	if !ok {
		c.add("$", "not_object", "The document must be a JSON object, got "+typeName(raw)+".")
		return ValidationResult{Issues: c.result()}
	}
	checkUnknownKeys(c, root, rootKeys, "$")

	version := 0
	if value, exists := root["schemaVersion"]; !exists {
		c.add("schemaVersion", "missing", "schemaVersion is required.")
	} else if n, ok := asInteger(value); !ok {
		c.add("schemaVersion", "invalid_type", "schemaVersion must be an integer, got "+typeName(value)+".")
	} else if n != SupportedSchemaVersion {
		c.add("schemaVersion", "unsupported_version", fmt.Sprintf("schemaVersion %d is not supported.", n), "The supported version is 1.")
	} else {
		version = int(n)
	}

	title, titleOK := checkString(c, root["title"], "title", 0, MaxTitleLength, true, "title")
	description, descOK := checkString(c, root["description"], "description", 0, MaxDescriptionLength, false, "description")
	if !titleOK {
		title = ""
	}
	if !descOK {
		description = ""
	}

	questions := make([]ValidatedQuestion, 0)
	seenQuestionIDs := make(map[string]struct{})
	if value, exists := root["questions"]; !exists {
		c.add("questions", "missing", "questions is required.")
	} else if list, ok := value.([]any); !ok {
		c.add("questions", "invalid_type", "questions must be an array, got "+typeName(value)+".")
	} else if len(list) == 0 {
		c.add("questions", "empty_array", "A quiz must contain at least one question.")
	} else if len(list) > MaxQuestions {
		c.add("questions", "too_many_questions", fmt.Sprintf("A quiz can contain at most %d questions.", MaxQuestions))
	} else {
		for index, item := range list {
			question := validateQuestion(c, item, index, seenQuestionIDs)
			if question != nil {
				questions = append(questions, *question)
			}
		}
	}

	if len(c.issues) > 0 {
		return ValidationResult{Issues: c.result()}
	}
	return ValidationResult{Quiz: &ValidatedQuiz{
		SchemaVersion: version,
		Title:         title,
		Description:   description,
		Questions:     questions,
	}}
}

func validateQuestion(c *issueCollector, raw any, index int, seenIDs map[string]struct{}) *ValidatedQuestion {
	path := fmt.Sprintf("questions[%d]", index)
	object, ok := asObject(raw)
	if !ok {
		c.add(path, "not_object", "Each question must be an object, got "+typeName(raw)+".")
		return nil
	}
	checkUnknownKeys(c, object, questionKeys, path)

	id, idOK := checkID(c, object["id"], path+".id", "question id")
	if idOK {
		if _, exists := seenIDs[id]; exists {
			c.add(path+".id", "duplicate", fmt.Sprintf("Question id %q is used more than once.", id), "Question ids must be unique within a quiz.")
			idOK = false
		} else {
			seenIDs[id] = struct{}{}
		}
	}

	rawType, exists := object["type"]
	if !exists {
		c.add(path+".type", "missing", "The question type is required.", "Use multiple_choice or true_false.")
		return nil
	}
	typeValue, ok := rawType.(string)
	if !ok {
		c.add(path+".type", "invalid_type", "The question type must be a string, got "+typeName(rawType)+".")
		return nil
	}
	if typeValue != string(QuestionMultipleChoice) && typeValue != string(QuestionTrueFalse) {
		c.add(path+".type", "unsupported_type", fmt.Sprintf("Question type %q is not supported.", typeValue), "Use multiple_choice or true_false.")
		return nil
	}

	prompt, promptOK := checkString(c, object["prompt"], path+".prompt", 1, MaxPromptLength, true, "prompt")
	explanation, expOK := checkString(c, object["explanation"], path+".explanation", 0, MaxExplanationLength, false, "explanation")
	var explanationPtr *string
	if expOK && explanation != "" {
		explanationPtr = &explanation
	}

	if typeValue == string(QuestionMultipleChoice) {
		return validateMultipleChoice(c, object, path, id, idOK, prompt, promptOK, explanationPtr)
	}
	return validateTrueFalse(c, object, path, id, idOK, prompt, promptOK, explanationPtr)
}

func validateMultipleChoice(c *issueCollector, object map[string]any, path, id string, idOK bool, prompt string, promptOK bool, explanation *string) *ValidatedQuestion {
	if _, exists := object["correctAnswer"]; exists {
		c.add(path+".correctAnswer", "forbidden", "correctAnswer is not allowed for a multiple-choice question.", "Use correctOptionId.")
	}

	options := make([]ValidatedOption, 0)
	seenOptionIDs := make(map[string]struct{})
	rawOptions, exists := object["options"]
	if !exists {
		c.add(path+".options", "missing", "Multiple-choice questions require options.")
	} else if list, ok := rawOptions.([]any); !ok {
		c.add(path+".options", "invalid_type", "options must be an array, got "+typeName(rawOptions)+".")
	} else if len(list) < MinOptionsPerQuestion {
		c.add(path+".options", "too_small", fmt.Sprintf("A multiple-choice question needs at least %d options.", MinOptionsPerQuestion))
	} else if len(list) > MaxOptionsPerQuestion {
		c.add(path+".options", "too_big", fmt.Sprintf("A multiple-choice question can have at most %d options.", MaxOptionsPerQuestion))
	} else {
		for index, item := range list {
			option := validateOption(c, item, fmt.Sprintf("%s.options[%d]", path, index), seenOptionIDs)
			if option != nil {
				options = append(options, *option)
			}
		}
	}

	var correctOptionID *string
	rawCorrect, exists := object["correctOptionId"]
	if !exists {
		c.add(path+".correctOptionId", "missing", "correctOptionId is required for a multiple-choice question.")
	} else if value, ok := rawCorrect.(string); !ok {
		c.add(path+".correctOptionId", "invalid_type", "correctOptionId must be a string, got "+typeName(rawCorrect)+".")
	} else if _, known := seenOptionIDs[value]; !known {
		c.add(path+".correctOptionId", "unknown_option", fmt.Sprintf("Option id %q does not match any option in this question.", value))
	} else {
		correctOptionID = &value
	}

	if !idOK || !promptOK || len(options) < MinOptionsPerQuestion || correctOptionID == nil {
		return nil
	}
	return &ValidatedQuestion{
		ID:              id,
		Type:            QuestionMultipleChoice,
		Prompt:          prompt,
		Explanation:     explanation,
		Options:         options,
		CorrectOptionID: correctOptionID,
		CorrectAnswer:   nil,
	}
}

func validateTrueFalse(c *issueCollector, object map[string]any, path, id string, idOK bool, prompt string, promptOK bool, explanation *string) *ValidatedQuestion {
	if _, exists := object["options"]; exists {
		c.add(path+".options", "forbidden", "options is not allowed for a true/false question.", "Use correctAnswer.")
	}
	if _, exists := object["correctOptionId"]; exists {
		c.add(path+".correctOptionId", "forbidden", "correctOptionId is not allowed for a true/false question.", "Use correctAnswer.")
	}

	var correctAnswer *bool
	rawCorrect, exists := object["correctAnswer"]
	if !exists {
		c.add(path+".correctAnswer", "missing", "correctAnswer is required for a true/false question.")
	} else if value, ok := rawCorrect.(bool); !ok {
		c.add(path+".correctAnswer", "not_boolean", "correctAnswer must be true or false, got "+typeName(rawCorrect)+".")
	} else {
		correctAnswer = &value
	}

	if !idOK || !promptOK || correctAnswer == nil {
		return nil
	}
	return &ValidatedQuestion{
		ID:              id,
		Type:            QuestionTrueFalse,
		Prompt:          prompt,
		Explanation:     explanation,
		Options:         []ValidatedOption{},
		CorrectOptionID: nil,
		CorrectAnswer:   correctAnswer,
	}
}

func validateOption(c *issueCollector, raw any, path string, seenIDs map[string]struct{}) *ValidatedOption {
	object, ok := asObject(raw)
	if !ok {
		c.add(path, "not_object", "Each option must be an object, got "+typeName(raw)+".")
		return nil
	}
	checkUnknownKeys(c, object, optionKeys, path)

	id, idOK := checkID(c, object["id"], path+".id", "option id")
	if idOK {
		if _, exists := seenIDs[id]; exists {
			c.add(path+".id", "duplicate", fmt.Sprintf("Option id %q is used more than once.", id), "Option ids must be unique within a question.")
			idOK = false
		} else {
			seenIDs[id] = struct{}{}
		}
	}
	text, textOK := checkString(c, object["text"], path+".text", 1, MaxOptionTextLength, true, "option text")
	if !idOK || !textOK {
		return nil
	}
	return &ValidatedOption{ID: id, Text: text}
}

func checkID(c *issueCollector, raw any, path, label string) (string, bool) {
	if raw == nil {
		c.add(path, "missing", label+" is required.")
		return "", false
	}
	value, ok := raw.(string)
	if !ok {
		c.add(path, "invalid_type", label+" must be a string, got "+typeName(raw)+".")
		return "", false
	}
	if !idPattern.MatchString(value) {
		c.add(path, "invalid_id", fmt.Sprintf("%s %q is not valid.", label, value), "Use 1-64 letters, digits, hyphens or underscores.")
		return "", false
	}
	return value, true
}

func checkString(c *issueCollector, raw any, path string, min, max int, required bool, label string) (string, bool) {
	if raw == nil {
		if required {
			c.add(path, "missing", label+" is required.")
			return "", false
		}
		return "", true
	}
	value, ok := raw.(string)
	if !ok {
		c.add(path, "invalid_type", label+" must be a string, got "+typeName(raw)+".")
		return "", false
	}
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		if required {
			c.add(path, "empty_string", label+" cannot be empty.")
			return "", false
		}
		return "", true
	}
	if len([]rune(trimmed)) < min {
		c.add(path, "too_small", fmt.Sprintf("%s is too short.", label))
		return "", false
	}
	if len([]rune(trimmed)) > max {
		c.add(path, "too_big", fmt.Sprintf("%s is too long (maximum %d characters).", label, max))
		return "", false
	}
	return trimmed, true
}

func checkUnknownKeys(c *issueCollector, object map[string]any, allowed map[string]struct{}, path string) {
	for key := range object {
		if _, ok := allowed[key]; ok {
			continue
		}
		fieldPath := key
		if path != "$" {
			fieldPath = path + "." + key
		}
		c.add(fieldPath, "unknown_key", fmt.Sprintf("Unknown field %q.", key), "Check the spelling and the documented fields.")
	}
}

func asObject(raw any) (map[string]any, bool) {
	object, ok := raw.(map[string]any)
	return object, ok
}

func asInteger(raw any) (int64, bool) {
	number, ok := raw.(json.Number)
	if !ok {
		return 0, false
	}
	value, err := number.Int64()
	return value, err == nil
}

func typeName(raw any) string {
	switch raw.(type) {
	case nil:
		return "null"
	case string:
		return "string"
	case bool:
		return "boolean"
	case json.Number:
		return "number"
	case []any:
		return "array"
	case map[string]any:
		return "object"
	default:
		return fmt.Sprintf("%T", raw)
	}
}

// Canonical structs are used for a stable SHA-256 fingerprint. They mirror
// the functional reference: the hash covers the whole document, including
// question and option order.
type canonicalQuiz struct {
	SchemaVersion int                 `json:"schemaVersion"`
	Title         string              `json:"title"`
	Description   string              `json:"description"`
	Questions     []canonicalQuestion `json:"questions"`
}

type canonicalQuestion struct {
	ID              string            `json:"id"`
	Type            QuestionType      `json:"type"`
	Prompt          string            `json:"prompt"`
	Explanation     *string           `json:"explanation"`
	Options         []canonicalOption `json:"options"`
	CorrectOptionID *string           `json:"correctOptionId"`
	CorrectAnswer   *bool             `json:"correctAnswer"`
}

type canonicalOption struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

// ComputeContentHash returns the stable fingerprint used for duplicate checks.
func ComputeContentHash(quiz ValidatedQuiz) string {
	canonical := canonicalQuiz{
		SchemaVersion: quiz.SchemaVersion,
		Title:         quiz.Title,
		Description:   quiz.Description,
		Questions:     make([]canonicalQuestion, 0, len(quiz.Questions)),
	}
	for _, question := range quiz.Questions {
		options := make([]canonicalOption, 0, len(question.Options))
		for _, option := range question.Options {
			options = append(options, canonicalOption{ID: option.ID, Text: option.Text})
		}
		canonical.Questions = append(canonical.Questions, canonicalQuestion{
			ID:              question.ID,
			Type:            question.Type,
			Prompt:          question.Prompt,
			Explanation:     question.Explanation,
			Options:         options,
			CorrectOptionID: question.CorrectOptionID,
			CorrectAnswer:   question.CorrectAnswer,
		})
	}
	data, _ := json.Marshal(canonical)
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func SummarizeQuiz(quiz ValidatedQuiz) QuizSummary {
	summary := QuizSummary{QuestionCount: len(quiz.Questions)}
	for _, question := range quiz.Questions {
		if question.Type == QuestionMultipleChoice {
			summary.MultipleChoiceCount++
			summary.OptionCount += len(question.Options)
		} else {
			summary.TrueFalseCount++
		}
		if question.Explanation != nil {
			summary.QuestionsWithExplain++
		}
	}
	return summary
}
