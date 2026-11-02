import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class ApiClient {
  ApiClient({required this.baseUrl, required this.storage});

  String baseUrl;
  final FlutterSecureStorage storage;

  static const _tokenKey = 'helloquez_session_token';

  Future<String?> get token async => storage.read(key: _tokenKey);

  Future<void> setToken(String? value) async {
    if (value == null) {
      await storage.delete(key: _tokenKey);
    } else {
      await storage.write(key: _tokenKey, value: value);
    }
  }

  Future<Map<String, String>> _headers({bool mobile = false}) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (mobile) headers['X-Client-Kind'] = 'mobile';
    final token = await this.token;
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  Future<Map<String, dynamic>> guestMobile() async {
    final response = await http.post(_uri('/v1/auth/guest'), headers: await _headers(mobile: true));
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    await setToken(body['session_token'] as String?);
    return body;
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await http.post(
      _uri('/v1/auth/login'),
      headers: await _headers(mobile: true),
      body: jsonEncode({'email': email, 'password': password}),
    );
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    await setToken(body['session_token'] as String?);
    return body;
  }

  Future<Map<String, dynamic>> register(String email, String password, String name) async {
    final response = await http.post(
      _uri('/v1/auth/register'),
      headers: await _headers(mobile: true),
      body: jsonEncode({
        'email': email,
        'password': password,
        'display_name': name,
        'locale': 'en',
        'timezone': DateTime.now().timeZoneName,
      }),
    );
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    await setToken(body['session_token'] as String?);
    return body;
  }

  Future<List<dynamic>> listQuizzes() async {
    final response = await http.get(_uri('/v1/quizzes'), headers: await _headers());
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    return body['quizzes'] as List<dynamic>;
  }

  Future<Map<String, dynamic>> quizDetail(String id) async {
    final response = await http.get(_uri('/v1/quizzes/$id?include=answers'), headers: await _headers());
    _check(response);
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> startAttempt(String quizId, String clientAttemptId) async {
    final response = await http.post(
      _uri('/v1/attempts'),
      headers: await _headers(),
      body: jsonEncode({'quiz_id': quizId, 'client_attempt_id': clientAttemptId}),
    );
    _check(response);
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> submitAnswer(
    String attemptId,
    String questionId, {
    String? optionId,
    bool? answer,
  }) async {
    final response = await http.put(
      _uri('/v1/attempts/$attemptId/answers/$questionId'),
      headers: await _headers(),
      body: jsonEncode({
        if (optionId != null) 'option_id': optionId,
        if (answer != null) 'answer': answer,
      }),
    );
    _check(response);
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> completeAttempt(String attemptId) async {
    final response = await http.post(
      _uri('/v1/attempts/$attemptId/complete'),
      headers: await _headers(),
    );
    _check(response);
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<void> logout() async {
    await http.post(_uri('/v1/auth/logout'), headers: await _headers());
    await setToken(null);
  }

  void _check(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('HTTP ${response.statusCode}: ${response.body}');
    }
  }
}
