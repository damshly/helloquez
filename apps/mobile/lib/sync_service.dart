import 'database.dart';
import 'api_client.dart';
import 'models.dart';

class SyncService {
  SyncService({required this.client, required this.database});

  final ApiClient client;
  final AppDatabase database;

  Future<String> syncCatalog() async {
    final summaries = await client.listQuizzes();
    int count = 0;
    for (final item in summaries) {
      final detail = await client.quizDetail(item['id'] as String);
      final quiz = Quiz.fromApi(detail);
      await database.saveQuiz(quiz);
      count++;
    }
    return 'Synced $count quizzes';
  }

  Future<String> syncAttempts() async {
    final pending = await database.pendingAttempts();
    int synced = 0;
    for (final row in pending) {
      final attemptId = row['id'] as String;
      final quiz = await database.getQuiz(row['quiz_id'] as String);
      if (quiz == null || quiz.remoteId == null) continue;
      try {
        await client.startAttempt(quiz.remoteId!, attemptId);
        final answers = await database.answersFor(attemptId);
        for (final answer in answers) {
          await client.submitAnswer(
            attemptId,
            answer['question_id'] as String,
            optionId: answer['selected_option_id'] as String?,
            answer: answer['selected_answer'] == null
                ? null
                : answer['selected_answer'] == 1,
          );
        }
        final result = await client.completeAttempt(attemptId);
        final xp = (result['attempt'] as Map<String, dynamic>)['xp_awarded'] as int;
        await database.markAttemptSynced(attemptId, xp);
        synced++;
      } catch (_) {
        // Keep the attempt pending and try again later.
      }
    }
    return 'Synced $synced of ${pending.length} attempts';
  }
}
