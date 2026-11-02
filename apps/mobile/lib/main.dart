import 'package:flutter/material.dart';

import 'database.dart';
import 'models.dart';
import 'screens.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await AppDatabase.instance.ensureSampleQuiz();
  runApp(const HelloQuezApp());
}

class HelloQuezApp extends StatelessWidget {
  const HelloQuezApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'HelloQuez',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0C6B5D)),
        scaffoldBackgroundColor: const Color(0xFFF4F1E9),
        useMaterial3: true,
      ),
      initialRoute: '/',
      routes: {
        '/': (context) => const HomeScreen(),
        '/library': (context) => const LibraryScreen(),
        '/detail': (context) => QuizDetailScreen(
              quiz: ModalRoute.of(context)!.settings.arguments as Quiz,
            ),
        '/play': (context) => PlayScreen(
              quiz: ModalRoute.of(context)!.settings.arguments as Quiz,
            ),
        '/results': (context) => const ResultsScreen(),
        '/import': (context) => const ImportScreen(),
        '/stats': (context) => const StatsScreen(),
        '/settings': (context) => const SettingsScreen(),
      },
    );
  }
}
