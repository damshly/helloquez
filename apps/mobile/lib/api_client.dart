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

  Future<Map<String, String>> _headers() async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final token = await this.token;
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  Future<Map<String, dynamic>> guest() async {
    final response = await http.post(_uri('/v1/auth/guest'), headers: await _headers());
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    await setToken(body['session_token'] as String? ?? (response.headers['set-cookie']));
    // The web cookie is not available to mobile; the API also returns the token
    // only when X-Client-Kind is mobile. Ask for it explicitly.
    return body;
  }

  Future<Map<String, dynamic>> guestMobile() async {
    final headers = await _headers();
    headers['X-Client-Kind'] = 'mobile';
    final response = await http.post(_uri('/v1/auth/guest'), headers: headers);
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    await setToken(body['session_token'] as String?);
    return body;
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    final headers = await _headers();
    headers['X-Client-Kind'] = 'mobile';
    final response = await http.post(
      _uri('/v1/auth/login'),
      headers: headers,
      body: jsonEncode({'email': email, 'password': password}),
    );
    _check(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    await setToken(body['session_token'] as String?);
    return body;
  }

  Future<Map<String, dynamic>> register(String email, String password, String name) async {
    final headers = await _headers();
    headers['X-Client-Kind'] = 'mobile';
    final response = await http.post(
      _uri('/v1/auth/register'),
      headers: headers,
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

  Future<void> logout() async {
    final response = await http.post(_uri('/v1/auth/logout'), headers: await _headers());
    _check(response);
    await setToken(null);
  }

  void _check(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('HTTP ${response.statusCode}: ${response.body}');
    }
  }
}
