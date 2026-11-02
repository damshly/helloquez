import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api_client.dart';
import 'database.dart';
import 'models.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('HelloQuez')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Turn practice into quests.',
                    style: Theme.of(context).textTheme.headlineMedium),
                const SizedBox(height: 12),
                const Text('Offline-first quizzes with SQLite. Sync when you are online.'),
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: () => Navigator.pushNamed(context, '/library'),
                  child: const Text('Quiz library'),
                ),
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: () => Navigator.pushNamed(context, '/import'),
                  child: const Text('Import a quiz'),
                ),
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: () => Navigator.pushNamed(context, '/stats'),
                  child: const Text('Statistics'),
                ),
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () => Navigator.pushNamed(context, '/settings'),
                  child: const Text('Settings and sync'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class LibraryScreen extends StatefulWidget {
  const LibraryScreen({super.key});

  @override
  State<LibraryScreen> createState() => _LibraryScreenState();
}

class _LibraryScreenState extends State<LibraryScreen> {
  List<Quiz> _quizzes = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final quizzes = await AppDatabase.instance.listQuizzes();
    if (mounted) setState(() { _quizzes = quizzes; _loading = false; });
  }

  Future<void> _delete(Quiz quiz) async {
    await AppDatabase.instance.deleteQuiz(quiz.id);
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Quiz library')),
      floatingActionButton: FloatingActionButton(
        onPressed: () async {
          await Navigator.pushNamed(context, '/import');
          await _load();
        },
        child: const Icon(Icons.add),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _quizzes.isEmpty
              ? const Center(child: Text('Your library is empty. Import a quiz.'))
              : ListView.builder(
                  itemCount: _quizzes.length,
                  itemBuilder: (context, index) {
                    final quiz = _quizzes[index];
                    return Card(
                      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      child: ListTile(
                        title: Text(quiz.title),
                        subtitle: Text('${quiz.questions.length} questions'),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () => _delete(quiz),
                        ),
                        onTap: () => Navigator.pushNamed(context, '/detail', arguments: quiz),
                      ),
                    );
                  },
                ),
    );
  }
}

class QuizDetailScreen extends StatelessWidget {
  const QuizDetailScreen({super.key, required this.quiz});
  final Quiz quiz;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(quiz.title)),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(quiz.description),
            const SizedBox(height: 12),
            Text('${quiz.questions.length} questions'),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: () => Navigator.pushNamed(context, '/play', arguments: quiz),
              child: const Text('Start lesson'),
            ),
          ],
        ),
      ),
    );
  }
}

class PlayScreen extends StatefulWidget {
  const PlayScreen({super.key, required this.quiz});
  final Quiz quiz;

  @override
  State<PlayScreen> createState() => _PlayScreenState();
}

class _PlayScreenState extends State<PlayScreen> {
  int _index = 0;
  String? _selection;
  bool? _selectedBool;
  bool _submitted = false;
  bool _correct = false;
  int _correctCount = 0;
  String? _error;
  String? _attemptId;
  final Map<String, bool> _answers = {};

  QuizQuestion get _question => widget.quiz.questions[_index];

  void _selectOption(String id) {
    if (_submitted) return;
    setState(() { _selection = id; _selectedBool = null; });
  }

  void _selectBool(bool value) {
    if (_submitted) return;
    setState(() { _selectedBool = value; _selection = null; });
  }

  Future<void> _submit() async {
    if (_submitted) return;
    if (_question.type == 'multiple_choice' && _selection == null) return;
    if (_question.type == 'true_false' && _selectedBool == null) return;
    _attemptId ??= await AppDatabase.instance.startAttempt(widget.quiz.id);

    final selected = _question.type == 'multiple_choice' ? _selection : _selectedBool;
    final isCorrect = _question.isCorrectAnswer(selected);
    if (isCorrect) _correctCount++;
    _answers[_question.id] = isCorrect;
    await AppDatabase.instance.submitAnswer(
      _attemptId!,
      _question.id,
      _selection,
      _selectedBool,
      isCorrect,
    );
    setState(() {
      _submitted = true;
      _correct = isCorrect;
    });
  }

  Future<void> _continue() async {
    if (_index < widget.quiz.questions.length - 1) {
      setState(() {
        _index++;
        _selection = null;
        _selectedBool = null;
        _submitted = false;
        _correct = false;
      });
      return;
    }
    _attemptId ??= await AppDatabase.instance.startAttempt(widget.quiz.id);
    final xp = _calculateXp(_correctCount, widget.quiz.questions.length);
    await AppDatabase.instance.completeAttempt(_attemptId!, _correctCount, widget.quiz.questions.length, xp);
    if (!mounted) return;
    Navigator.pushReplacementNamed(
      context,
      '/results',
      arguments: {
        'quizTitle': widget.quiz.title,
        'correctCount': _correctCount,
        'total': widget.quiz.questions.length,
        'xp': xp,
        'answers': _answers,
        'questions': widget.quiz.questions,
      },
    );
  }

  int _calculateXp(int correct, int total) {
    int bonus = 0;
    if (total > 0) {
      final scaled = correct * 10000;
      if (scaled >= total * 10000) {
        bonus = 25;
      } else if (scaled >= total * 8000) {
        bonus = 15;
      } else if (scaled >= total * 5000) {
        bonus = 5;
      }
    }
    final safe = correct.clamp(0, total);
    return 10 + 5 * safe + bonus;
  }

  @override
  Widget build(BuildContext context) {
    final question = _question;
    final progress = (_index + 1) / widget.quiz.questions.length;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.quiz.title),
        actions: [
          IconButton(
            icon: const Icon(Icons.close),
            onPressed: () => Navigator.pop(context),
          ),
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            LinearProgressIndicator(value: progress),
            const SizedBox(height: 8),
            Text('Question ${_index + 1} of ${widget.quiz.questions.length}'),
            const SizedBox(height: 16),
            Text(question.prompt, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            if (question.type == 'multiple_choice')
              ...question.options.map((option) {
                final selected = _selection == option.optionRef;
                Color? color;
                if (_submitted) {
                  if (option.isCorrect) color = Colors.green.shade100;
                  if (selected && !option.isCorrect) color = Colors.red.shade100;
                } else if (selected) {
                  color = Colors.blue.shade100;
                }
                return Card(
                  color: color,
                  child: ListTile(
                    title: Text(option.text),
                    onTap: () => _selectOption(option.optionRef),
                  ),
                );
              })
            else
              Row(
                children: [
                  Expanded(
                    child: ChoiceChip(
                      label: const Text('True'),
                      selected: _selectedBool == true,
                      onSelected: (_) => _selectBool(true),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: ChoiceChip(
                      label: const Text('False'),
                      selected: _selectedBool == false,
                      onSelected: (_) => _selectBool(false),
                    ),
                  ),
                ],
              ),
            const SizedBox(height: 16),
            if (_submitted)
              Card(
                color: _correct ? Colors.green.shade50 : Colors.red.shade50,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_correct ? 'Correct' : 'Not quite', style: const TextStyle(fontWeight: FontWeight.bold)),
                      if (!_correct && question.type == 'multiple_choice')
                        Text('Answer: ${question.options.firstWhere((o) => o.isCorrect).text}'),
                      if (!_correct && question.type == 'true_false')
                        Text('Answer: ${question.correctAnswer == true ? 'True' : 'False'}'),
                      if (question.explanation != null) Text(question.explanation!),
                    ],
                  ),
                ),
              ),
            const Spacer(),
            if (_error != null) Text(_error!, style: const TextStyle(color: Colors.red)),
            FilledButton(
              onPressed: _submitted ? _continue : _submit,
              child: Text(_submitted
                  ? (_index == widget.quiz.questions.length - 1 ? 'See results' : 'Continue')
                  : 'Check answer'),
            ),
          ],
        ),
      ),
    );
  }
}

class ResultsScreen extends StatelessWidget {
  const ResultsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final args = ModalRoute.of(context)!.settings.arguments as Map<String, dynamic>;
    final correct = args['correctCount'] as int;
    final total = args['total'] as int;
    final xp = args['xp'] as int;
    final questions = args['questions'] as List<QuizQuestion>;
    final answers = args['answers'] as Map<String, bool>;
    final accuracy = total == 0 ? 0.0 : correct / total;
    return Scaffold(
      appBar: AppBar(title: const Text('Results')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Score: $correct / $total', style: Theme.of(context).textTheme.headlineMedium),
            Text('Accuracy: ${(accuracy * 100).toStringAsFixed(1)}%'),
            Text('XP earned: $xp'),
            const SizedBox(height: 16),
            Expanded(
              child: ListView.builder(
                itemCount: questions.length,
                itemBuilder: (context, index) {
                  final question = questions[index];
                  final isCorrect = answers[question.id] ?? false;
                  return Card(
                    color: isCorrect ? Colors.green.shade50 : Colors.red.shade50,
                    child: ListTile(
                      title: Text(question.prompt),
                      subtitle: Text(isCorrect ? 'Correct' : 'Incorrect'),
                    ),
                  );
                },
              ),
            ),
            FilledButton(
              onPressed: () => Navigator.pushNamedAndRemoveUntil(context, '/library', (route) => false),
              child: const Text('Back to library'),
            ),
          ],
        ),
      ),
    );
  }
}

class ImportScreen extends StatefulWidget {
  const ImportScreen({super.key});

  @override
  State<ImportScreen> createState() => _ImportScreenState();
}

class _ImportScreenState extends State<ImportScreen> {
  final _controller = TextEditingController();
  String? _error;
  String? _success;

  Future<void> _import() async {
    setState(() { _error = null; _success = null; });
    try {
      final decoded = jsonDecode(_controller.text) as Map<String, dynamic>;
      final quiz = Quiz.fromJson(decoded);
      if (quiz.title.trim().isEmpty || quiz.questions.isEmpty) {
        throw const FormatException('Quiz must have a title and at least one question.');
      }
      await AppDatabase.instance.saveQuiz(quiz);
      setState(() { _success = 'Imported ${quiz.title}'; });
    } catch (error) {
      setState(() { _error = 'Invalid quiz document: $error'; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Import a quiz')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: TextField(
                controller: _controller,
                maxLines: null,
                expands: true,
                decoration: const InputDecoration(
                  border: OutlineInputBorder(),
                  hintText: 'Paste quiz JSON here',
                ),
              ),
            ),
            const SizedBox(height: 12),
            if (_error != null) Text(_error!, style: const TextStyle(color: Colors.red)),
            if (_success != null) Text(_success!, style: const TextStyle(color: Colors.green)),
            FilledButton(onPressed: _import, child: const Text('Import quiz')),
          ],
        ),
      ),
    );
  }
}

class StatsScreen extends StatefulWidget {
  const StatsScreen({super.key});

  @override
  State<StatsScreen> createState() => _StatsScreenState();
}

class _StatsScreenState extends State<StatsScreen> {
  int _quizzes = 0;
  int _attempts = 0;
  int _completed = 0;
  int _xp = 0;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final quizzes = await AppDatabase.instance.listQuizzes();
    final attempts = await AppDatabase.instance.recentAttempts();
    int completed = 0;
    int xp = 0;
    for (final attempt in attempts) {
      if (attempt['status'] == 'completed') {
        completed++;
        xp += attempt['xp_awarded'] as int;
      }
    }
    if (mounted) {
      setState(() {
        _quizzes = quizzes.length;
        _attempts = attempts.length;
        _completed = completed;
        _xp = xp;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Statistics')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Quizzes: $_quizzes'),
                  Text('Sessions: $_attempts'),
                  Text('Completed: $_completed'),
                  Text('Total XP: $_xp'),
                ],
              ),
            ),
    );
  }
}

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final _urlController = TextEditingController(text: 'http://10.0.2.2:8090');
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  String? _status;

  @override
  void initState() {
    super.initState();
    AppDatabase.instance.setting('api_base_url').then((value) {
      if (value != null && mounted) _urlController.text = value;
    });
  }

  Future<ApiClient> _client() async {
    final url = _urlController.text.trim();
    await AppDatabase.instance.setSetting('api_base_url', url);
    return ApiClient(baseUrl: url, storage: const FlutterSecureStorage());
  }

  Future<void> _guest() async {
    final client = await _client();
    try {
      await client.guestMobile();
      setState(() => _status = 'Guest session created');
    } catch (error) {
      setState(() => _status = 'Guest failed: $error');
    }
  }

  Future<void> _login() async {
    final client = await _client();
    try {
      await client.login(_emailController.text.trim(), _passwordController.text);
      setState(() => _status = 'Signed in');
    } catch (error) {
      setState(() => _status = 'Login failed: $error');
    }
  }

  Future<void> _register() async {
    final client = await _client();
    try {
      await client.register(_emailController.text.trim(), _passwordController.text, 'Mobile User');
      setState(() => _status = 'Account created');
    } catch (error) {
      setState(() => _status = 'Registration failed: $error');
    }
  }

  Future<void> _sync() async {
    final client = await _client();
    try {
      final summaries = await client.listQuizzes();
      int count = 0;
      for (final item in summaries) {
        final detail = await client.quizDetail(item['id'] as String);
        final quiz = Quiz.fromApi(detail);
        await AppDatabase.instance.saveQuiz(quiz);
        count++;
      }
      setState(() => _status = 'Synced $count quizzes');
    } catch (error) {
      setState(() => _status = 'Sync failed: $error');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: ListView(
          children: [
            TextField(
              controller: _urlController,
              decoration: const InputDecoration(labelText: 'API base URL', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _emailController,
              decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _passwordController,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                FilledButton(onPressed: _guest, child: const Text('Guest')),
                FilledButton(onPressed: _login, child: const Text('Sign in')),
                FilledButton(onPressed: _register, child: const Text('Register')),
                OutlinedButton(onPressed: _sync, child: const Text('Sync catalog')),
              ],
            ),
            if (_status != null) ...[
              const SizedBox(height: 12),
              Text(_status!),
            ],
            const SizedBox(height: 24),
            const Text(
              'Android emulator uses http://10.0.2.2:8090. '
              'iOS simulator or desktop uses http://127.0.0.1:8090.',
            ),
          ],
        ),
      ),
    );
  }
}
