import 'package:flutter_test/flutter_test.dart';

import 'package:helloquez_mobile/main.dart';

void main() {
  testWidgets('app builds', (WidgetTester tester) async {
    await tester.pumpWidget(const HelloQuezApp());
    await tester.pumpAndSettle();
    expect(find.text('HelloQuez'), findsOneWidget);
  });
}
