import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { BrandBar, BrandFooter, BrandLogo, BRAND } from '../components/brand';

function LoginScreenInner() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/dashboard');
    });
  }, []);

  async function login() {
    if (!username.trim() || !password) {
      Alert.alert('Login required', 'Enter both username and password.');
      return;
    }
    setLoading(true);
    const cleanUsername = username.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: `${cleanUsername}@panchayat.local`,
      password,
    });
    setLoading(false);
    if (error) {
      Alert.alert('Login failed', 'Check your username, password, and account status.');
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();
    if (profile?.role !== 'panchayat') {
      await supabase.auth.signOut();
      Alert.alert('Access denied', 'This account is not assigned to a Panchayat worker.');
      return;
    }
    const { data: panchayat, error: panchayatError } = await supabase
      .from('panchayats')
      .select('is_active,auth_user_id')
      .eq('auth_user_id', data.user.id)
      .maybeSingle();
    if (panchayatError || !panchayat?.is_active) {
      await supabase.auth.signOut();
      Alert.alert('Account disabled', 'This Panchayat account is inactive.');
      return;
    }

    router.replace('/dashboard');
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f3f5fc' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
        <BrandLogo size={56} />
        <Text style={{ marginLeft: 12, fontSize: 16, color: BRAND.navy, fontWeight: '800', letterSpacing: 1 }}>SANCHALANA SURVEY</Text>
      </View>
      <Text style={{ fontSize: 28, fontWeight: '800', color: '#161a3a', marginBottom: 28 }}>Worker login</Text>
      <Text style={{ marginBottom: 8, color: '#3a4263', fontWeight: '700' }}>Username</Text>
      <TextInput
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Enter your username"
        style={{ borderWidth: 1, borderColor: '#c5cce3', borderRadius: 10, backgroundColor: 'white', padding: 14, marginBottom: 18 }}
      />
      <Text style={{ marginBottom: 8, color: '#3a4263', fontWeight: '700' }}>Password</Text>
      <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: '#c5cce3', borderRadius: 10, backgroundColor: 'white', marginBottom: 24 }}>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          placeholder="Enter your password"
          style={{ flex: 1, padding: 14 }}
        />
        <Pressable onPress={() => setShowPassword((value) => !value)} style={{ justifyContent: 'center', paddingHorizontal: 14 }}>
          <Text style={{ color: '#1f4c97', fontWeight: '700' }}>{showPassword ? 'Hide' : 'Show'}</Text>
        </Pressable>
      </View>
      <Pressable
        disabled={loading}
        onPress={login}
        style={{ backgroundColor: BRAND.navy, borderBottomWidth: 4, borderBottomColor: BRAND.red, borderRadius: 10, padding: 16, alignItems: 'center', opacity: loading ? 0.6 : 1 }}
      >
        <Text style={{ color: 'white', fontWeight: '800', fontSize: 16 }}>{loading ? 'Signing in...' : 'Login'}</Text>
      </Pressable>
    </View>
  );
}

export default function LoginScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: BRAND.bg }}>
      <BrandBar />
      <View style={{ flex: 1 }}>
        <LoginScreenInner />
      </View>
      <BrandFooter />
    </View>
  );
}
