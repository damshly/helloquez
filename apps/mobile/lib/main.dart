import 'package:flutter/material.dart';

void main() {
  runApp(const HelloQuezMobileApp());
}

class HelloQuezMobileApp extends StatelessWidget {
  const HelloQuezMobileApp({super.key});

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
      home: const PlaceholderHome(),
    );
  }
}

class PlaceholderHome extends StatelessWidget {
  const PlaceholderHome({super.key});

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
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Turn practice into quests.',
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                const SizedBox(height: 12),
                const Text(
                  'The Flutter client is part of the monorepo from the start. '
                  'Offline-first playback and the sync outbox are deliberately deferred '
                  'until the web MVP and REST contract settle.',
                ),
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: () {},
                  child: const Text('Mobile MVP coming next'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
