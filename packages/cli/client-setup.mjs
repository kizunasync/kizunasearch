const vite = {
  file: 'supabase.js',
  lang: 'js',
  note: 'In a Vite app, set both variables in .env.local using your project’s Connect dialog. Create this client once in a module.',
  source: `import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

export const supabase = createClient(url, key)`,
}

const clients = {
  react: { ...vite, usage: '<Products supabase={supabase} />' },
  vue: { ...vite, usage: '<Products :supabase="supabase" />' },
  vanilla: { ...vite, usage: 'mountProducts(element, supabase)' },
  typescript: {
    ...vite,
    file: 'supabase.ts',
    lang: 'ts',
    usage: 'await searchProducts(supabase, query)',
  },
  svelte: {
    file: 'supabase.js',
    lang: 'js',
    note: 'For SvelteKit, use @supabase/ssr in browser code. If your layout already provides a client, use that instance. Create a separate client for each server request.',
    source: `import { createBrowserClient } from '@supabase/ssr'
import {
  PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  PUBLIC_SUPABASE_URL,
} from '$env/static/public'

export const supabase = createBrowserClient(
  PUBLIC_SUPABASE_URL,
  PUBLIC_SUPABASE_PUBLISHABLE_KEY,
)`,
    usage: '<Products {supabase} />',
  },
  expo: {
    file: 'supabase.js',
    lang: 'js',
    note: 'Install expo-sqlite and react-native-url-polyfill. Set the two EXPO_PUBLIC variables and create the client outside React so the session survives a remount.',
    source: `import 'react-native-url-polyfill/auto'
import 'expo-sqlite/localStorage/install'
import { createClient } from '@supabase/supabase-js'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Set the Supabase URL and publishable key.')
}

export const supabase = createClient(url, key, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})`,
    usage: '<ProductsExpo supabase={supabase} />',
  },
  swift: {
    file: 'Database.swift',
    lang: 'swift',
    note: 'Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the app target’s Info.plist. Keep this instance at app scope and pass it to the view after sign-in.',
    source: `import Foundation
import Supabase

let supabase: SupabaseClient = {
    let bundle = Bundle.main
    guard
        let value = bundle.object(forInfoDictionaryKey: "SUPABASE_URL") as? String,
        let url = URL(string: value),
        let key = bundle.object(forInfoDictionaryKey: "SUPABASE_PUBLISHABLE_KEY") as? String,
        !key.isEmpty
    else {
        preconditionFailure("Check the Supabase settings in Info.plist.")
    }

    return SupabaseClient(supabaseURL: url, supabaseKey: key)
}()`,
    usage: 'Products(supabase: supabase)',
  },
  kotlin: {
    file: 'Database.kt',
    lang: 'kotlin',
    note: 'Use your Android application package and define these two BuildConfig fields in Gradle. Add Auth and Postgrest to the client you use for sign-in.',
    source: `import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest

val supabase by lazy {
    createSupabaseClient(
        supabaseUrl = BuildConfig.SUPABASE_URL,
        supabaseKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY,
    ) {
        install(Auth)
        install(Postgrest)
    }
}`,
    usage: 'Products(supabase)',
  },
  dart: {
    file: 'database.dart',
    lang: 'dart',
    note: 'Pass both public values with --dart-define. Await initializeDatabase() in main before runApp, then use supabase in the widget tree.',
    source: `import 'package:flutter/widgets.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

Future<void> initializeDatabase() async {
  WidgetsFlutterBinding.ensureInitialized();

  await Supabase.initialize(
    url: const String.fromEnvironment('SUPABASE_URL'),
    publishableKey: const String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY'),
  );
}

final supabase = Supabase.instance.client;`,
    usage: 'Products(supabase: supabase)',
  },
  python: {
    file: 'database.py',
    lang: 'python',
    note: 'Set both environment variables before starting this script. In a web app, use the client for the current request so sessions stay separate.',
    source: `import os

from supabase import Client, create_client

supabase: Client = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_PUBLISHABLE_KEY"],
)`,
    usage: 'search_products(supabase, query)',
  },
  csharp: {
    file: 'Program.cs',
    lang: 'csharp',
    note: 'For a console app, set these environment variables and initialize the client once. In ASP.NET Core, resolve the client from the current user’s request scope.',
    source: `using System;
using Supabase;

var url = Environment.GetEnvironmentVariable("SUPABASE_URL")
    ?? throw new InvalidOperationException("Set SUPABASE_URL.");
var key = Environment.GetEnvironmentVariable("SUPABASE_PUBLISHABLE_KEY")
    ?? throw new InvalidOperationException("Set SUPABASE_PUBLISHABLE_KEY.");

var supabase = new Client(url, key, new SupabaseOptions());
await supabase.InitializeAsync();`,
    usage: 'await Products.SearchAsync(supabase, query)',
  },
}

export function clientSetup(platform) {
  if (!Object.hasOwn(clients, platform)) throw new Error('Unknown platform.')
  return clients[platform]
}
