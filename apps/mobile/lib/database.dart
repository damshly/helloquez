import 'dart:convert';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

import 'models.dart';

class AppDatabase {
  static final AppDatabase instance = AppDatabase._();
  AppDatabase._();

  Database? _db;

  Future<Database> get database async {
    if (_db != null) return _db!;
    final dir = await getApplicationDocumentsDirectory();
    final path = p.join(dir.path, 'helloquez.db');
    _db = await openDatabase(
      path,
      version: 2,
      onCreate: (db, version) async {
        await _createSchema(db);
      },
      onOpen: (db) async {
        await db.execute('PRAGMA foreign_keys = ON');
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        if (oldVersion < 2) {
          await db.execute('ALTER TABLE quizzes ADD COLUMN remote_id TEXT');
        }
      },
    );
    return _db!;
  }

  Future<void> _createSchema(Database db) async {
    await db.execute('''
CREATE TABLE quizzes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  remote_id TEXT,
  sync_state TEXT NOT NULL DEFAULT 'local'
);
''');
    await db.execute('''
CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  source_id TEXT NOT NULL,
  type TEXT NOT NULL,
  prompt TEXT NOT NULL,
  explanation TEXT,
  correct_option_id TEXT,
  correct_answer INTEGER,
  FOREIGN KEY(quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);
''');
    await db.execute('''
CREATE TABLE options (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  option_ref TEXT NOT NULL,
  text TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
);
''');
    await db.execute('''
CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL,
  status TEXT NOT NULL,
  total_questions INTEGER NOT NULL,
  correct_count INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  sync_state TEXT NOT NULL DEFAULT 'pending',
  FOREIGN KEY(quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);
''');
    await db.execute('''
CREATE TABLE answers (
  attempt_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  selected_option_id TEXT,
  selected_answer INTEGER,
  is_correct INTEGER NOT NULL,
  answered_at INTEGER NOT NULL,
  PRIMARY KEY (attempt_id, question_id),
  FOREIGN KEY(attempt_id) REFERENCES attempts(id) ON DELETE CASCADE
);
''');
    await db.execute('''
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
''');
  }

  Future<void> ensureSampleQuiz() async {
    final db = await database;
    final count = Sqflite.firstIntValue(await db.rawQuery('SELECT COUNT(*) FROM quizzes')) ?? 0;
    if (count > 0) return;
    final quiz = Quiz.fromJson(jsonDecode(_sampleQuiz) as Map<String, dynamic>);
    await saveQuiz(quiz);
  }

  Future<void> saveQuiz(Quiz quiz) async {
    final db = await database;
    await db.transaction((txn) async {
      await txn.insert('quizzes', {
        'id': quiz.id,
        'title': quiz.title,
        'description': quiz.description,
        'remote_id': quiz.remoteId,
        'sync_state': quiz.syncState,
      }, conflictAlgorithm: ConflictAlgorithm.replace);
      await txn.delete('questions', where: 'quiz_id = ?', whereArgs: [quiz.id]);
      for (final question in quiz.questions) {
        await txn.insert('questions', {
          'id': question.id,
          'quiz_id': quiz.id,
          'position': question.position,
          'source_id': question.sourceId,
          'type': question.type,
          'prompt': question.prompt,
          'explanation': question.explanation,
          'correct_option_id': question.correctOptionId,
          'correct_answer': question.correctAnswer == null ? null : (question.correctAnswer! ? 1 : 0),
        }, conflictAlgorithm: ConflictAlgorithm.replace);
        await txn.delete('options', where: 'question_id = ?', whereArgs: [question.id]);
        for (final option in question.options) {
          await txn.insert('options', {
            'id': option.id,
            'question_id': question.id,
            'position': question.options.indexOf(option),
            'option_ref': option.optionRef,
            'text': option.text,
            'is_correct': option.isCorrect ? 1 : 0,
          }, conflictAlgorithm: ConflictAlgorithm.replace);
        }
      }
    });
  }

  Future<List<Quiz>> listQuizzes() async {
    final db = await database;
    final rows = await db.query('quizzes', orderBy: 'title ASC');
    final quizzes = <Quiz>[];
    for (final row in rows) {
      final questions = await _loadQuestions(db, row['id'] as String);
      quizzes.add(Quiz(
        id: row['id'] as String,
        title: row['title'] as String,
        description: row['description'] as String? ?? '',
        questions: questions,
        remoteId: row['remote_id'] as String?,
        syncState: row['sync_state'] as String? ?? 'local',
      ));
    }
    return quizzes;
  }

  Future<Quiz?> getQuiz(String id) async {
    final db = await database;
    final rows = await db.query('quizzes', where: 'id = ?', whereArgs: [id], limit: 1);
    if (rows.isEmpty) return null;
    final row = rows.first;
    final questions = await _loadQuestions(db, id);
    return Quiz(
      id: row['id'] as String,
      title: row['title'] as String,
      description: row['description'] as String? ?? '',
      questions: questions,
      remoteId: row['remote_id'] as String?,
      syncState: row['sync_state'] as String? ?? 'local',
    );
  }

  Future<List<QuizQuestion>> _loadQuestions(Database db, String quizId) async {
    final questionRows = await db.query(
      'questions',
      where: 'quiz_id = ?',
      whereArgs: [quizId],
      orderBy: 'position ASC',
    );
    final questions = <QuizQuestion>[];
    for (final row in questionRows) {
      final optionRows = await db.query(
        'options',
        where: 'question_id = ?',
        whereArgs: [row['id']],
        orderBy: 'position ASC',
      );
      final options = optionRows.map((option) => QuizOption(
            id: option['id'] as String,
            optionRef: option['option_ref'] as String,
            text: option['text'] as String,
            isCorrect: option['is_correct'] == 1,
          )).toList();
      questions.add(QuizQuestion(
        id: row['id'] as String,
        sourceId: row['source_id'] as String,
        position: row['position'] as int,
        type: row['type'] as String,
        prompt: row['prompt'] as String,
        explanation: row['explanation'] as String?,
        options: options,
        correctOptionId: row['correct_option_id'] as String?,
        correctAnswer: row['correct_answer'] == null ? null : row['correct_answer'] == 1,
      ));
    }
    return questions;
  }

  Future<List<Map<String, dynamic>>> pendingAttempts() async {
    final db = await database;
    return db.query('attempts', where: "sync_state = 'pending' AND status = 'completed'");
  }

  Future<List<Map<String, dynamic>>> answersFor(String attemptId) async {
    final db = await database;
    return db.query('answers', where: 'attempt_id = ?', whereArgs: [attemptId]);
  }

  Future<void> markAttemptSynced(String attemptId, int xp) async {
    final db = await database;
    await db.update(
      'attempts',
      {'sync_state': 'synced', 'xp_awarded': xp, 'status': 'completed'},
      where: 'id = ?',
      whereArgs: [attemptId],
    );
  }

  Future<void> deleteQuiz(String id) async {
    final db = await database;
    await db.delete('quizzes', where: 'id = ?', whereArgs: [id]);
  }

  Future<String> startAttempt(String quizId) async {
    final db = await database;
    final id = DateTime.now().microsecondsSinceEpoch.toString();
    await db.insert('attempts', {
      'id': id,
      'quiz_id': quizId,
      'status': 'in_progress',
      'total_questions': (await getQuiz(quizId))!.questions.length,
      'correct_count': 0,
      'xp_awarded': 0,
      'started_at': DateTime.now().millisecondsSinceEpoch,
      'sync_state': 'pending',
    });
    return id;
  }

  Future<void> submitAnswer(String attemptId, String questionId, String? optionId, bool? answer, bool isCorrect) async {
    final db = await database;
    await db.insert('answers', {
      'attempt_id': attemptId,
      'question_id': questionId,
      'selected_option_id': optionId,
      'selected_answer': answer == null ? null : (answer ? 1 : 0),
      'is_correct': isCorrect ? 1 : 0,
      'answered_at': DateTime.now().millisecondsSinceEpoch,
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> completeAttempt(String attemptId, int correctCount, int total, int xp) async {
    final db = await database;
    await db.update(
      'attempts',
      {
        'status': 'completed',
        'correct_count': correctCount,
        'xp_awarded': xp,
        'completed_at': DateTime.now().millisecondsSinceEpoch,
        'sync_state': 'pending',
      },
      where: 'id = ?',
      whereArgs: [attemptId],
    );
  }

  Future<List<Map<String, dynamic>>> recentAttempts() async {
    final db = await database;
    return db.query('attempts', orderBy: 'started_at DESC', limit: 10);
  }

  Future<String?> setting(String key) async {
    final db = await database;
    final rows = await db.query('settings', where: 'key = ?', whereArgs: [key], limit: 1);
    if (rows.isEmpty) return null;
    return rows.first['value'] as String;
  }

  Future<void> setSetting(String key, String value) async {
    final db = await database;
    await db.insert('settings', {'key': key, 'value': value}, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  static const _sampleQuiz = r'''{
    "schemaVersion": 1,
    "title": "HelloQuez Starter",
    "description": "A short tour of the quiz engine.",
    "questions": [
      {"id":"q1","type":"multiple_choice","prompt":"Which status code means not found?","options":[{"id":"a","text":"200"},{"id":"b","text":"404"},{"id":"c","text":"500"}],"correctOptionId":"b","explanation":"404 means not found."},
      {"id":"q2","type":"true_false","prompt":"A PostgreSQL transaction can be rolled back.","correctAnswer":true,"explanation":"Yes."}
    ]
  }''';
}
