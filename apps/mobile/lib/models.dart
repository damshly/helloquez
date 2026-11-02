class QuizOption {
  final String id;
  final String optionRef;
  final String text;
  final bool isCorrect;
  QuizOption({
    required this.id,
    required this.optionRef,
    required this.text,
    this.isCorrect = false,
  });

  factory QuizOption.fromJson(Map<String, dynamic> json) => QuizOption(
        id: json['id'] as String,
        optionRef: json['option_ref'] as String? ?? json['id'] as String,
        text: json['text'] as String,
        isCorrect: json['is_correct'] == true || json['is_correct'] == 1,
      );

  Map<String, dynamic> toMap() => {
        'id': id,
        'option_ref': optionRef,
        'text': text,
        'is_correct': isCorrect ? 1 : 0,
      };
}

class QuizQuestion {
  final String id;
  final String sourceId;
  final int position;
  final String type;
  final String prompt;
  final String? explanation;
  final List<QuizOption> options;
  final String? correctOptionId;
  final bool? correctAnswer;
  QuizQuestion({
    required this.id,
    required this.sourceId,
    required this.position,
    required this.type,
    required this.prompt,
    this.explanation,
    this.options = const [],
    this.correctOptionId,
    this.correctAnswer,
  });

  bool isCorrectAnswer(Object? selected) {
    if (type == 'multiple_choice') {
      return selected == correctOptionId;
    }
    if (selected is bool) {
      return selected == correctAnswer;
    }
    return false;
  }

  factory QuizQuestion.fromJson(Map<String, dynamic> json) {
    final options = (json['options'] as List<dynamic>? ?? [])
        .map((item) => QuizOption.fromJson(item as Map<String, dynamic>))
        .toList();
    return QuizQuestion(
      id: json['id'] as String,
      sourceId: json['source_id'] as String? ?? json['id'] as String,
      position: json['position'] as int? ?? 0,
      type: json['type'] as String,
      prompt: json['prompt'] as String,
      explanation: json['explanation'] as String?,
      options: options,
      correctOptionId: json['correct_option_id'] as String?,
      correctAnswer: json['correct_answer'] as bool?,
    );
  }
}

class Quiz {
  final String id;
  final String title;
  final String description;
  final List<QuizQuestion> questions;
  final String? remoteId;
  final String syncState;
  Quiz({
    required this.id,
    required this.title,
    this.description = '',
    this.questions = const [],
    this.remoteId,
    this.syncState = 'local',
  });

  factory Quiz.fromJson(Map<String, dynamic> json) => Quiz(
        id: json['id'] as String,
        title: json['title'] as String,
        description: json['description'] as String? ?? '',
        questions: (json['questions'] as List<dynamic>? ?? [])
            .asMap()
            .entries
            .map((entry) => QuizQuestion.fromJson(
                  Map<String, dynamic>.from(entry.value as Map)
                    ..['position'] = entry.key,
                ))
            .toList(),
        syncState: json['sync_state'] as String? ?? 'local',
        remoteId: json['remote_id'] as String?,
      );

  factory Quiz.fromApi(Map<String, dynamic> json) {
    final questions = (json['questions'] as List<dynamic>? ?? [])
        .asMap()
        .entries
        .map((entry) {
      final question = entry.value as Map<String, dynamic>;
      final options = (question['options'] as List<dynamic>? ?? [])
          .asMap()
          .entries
          .map((optionEntry) {
        final option = optionEntry.value as Map<String, dynamic>;
        return QuizOption(
          id: option['id'] as String,
          optionRef: option['option_ref'] as String? ?? option['id'] as String,
          text: option['text'] as String,
          isCorrect: option['is_correct'] == true || option['is_correct'] == 1,
        );
      }).toList();
      String? correctOptionId;
      for (final option in options) {
        if (option.isCorrect) {
          correctOptionId = option.optionRef;
        }
      }
      return QuizQuestion(
        id: question['id'] as String,
        sourceId: question['source_id'] as String? ?? question['id'] as String,
        position: question['position'] as int? ?? entry.key,
        type: question['type'] as String,
        prompt: question['prompt'] as String,
        explanation: question['explanation'] as String?,
        options: options,
        correctOptionId: correctOptionId,
        correctAnswer: question['correct_answer'] as bool?,
      );
    }).toList();
    return Quiz(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String? ?? '',
      questions: questions,
      remoteId: json['id'] as String,
      syncState: 'synced',
    );
  }

  Map<String, dynamic> toJson() => {
        'schemaVersion': 1,
        'title': title,
        'description': description,
        'questions': questions.map((question) => <String, dynamic>{
            'id': question.sourceId,
            'type': question.type,
            'prompt': question.prompt,
            if (question.explanation != null) 'explanation': question.explanation,
            if (question.type == 'multiple_choice')
              'options': question.options.map((option) => <String, dynamic>{'id': option.optionRef, 'text': option.text}).toList(),
            if (question.type == 'multiple_choice') 'correctOptionId': question.correctOptionId,
            if (question.type == 'true_false') 'correctAnswer': question.correctAnswer,
          }).toList(),

      };
}

class AttemptAnswer {
  final String questionId;
  final String? selectedOptionId;
  final bool? selectedAnswer;
  final bool isCorrect;
  final int answeredAt;
  AttemptAnswer({
    required this.questionId,
    this.selectedOptionId,
    this.selectedAnswer,
    required this.isCorrect,
    required this.answeredAt,
  });
}

class Attempt {
  final String id;
  final String quizId;
  final String status;
  final int totalQuestions;
  final int correctCount;
  final int xpAwarded;
  final int startedAt;
  final int? completedAt;
  final String syncState;
  Attempt({
    required this.id,
    required this.quizId,
    required this.status,
    required this.totalQuestions,
    this.correctCount = 0,
    this.xpAwarded = 0,
    required this.startedAt,
    this.completedAt,
    this.syncState = 'pending',
  });
}
