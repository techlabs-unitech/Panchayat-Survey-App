import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from '../lib/supabase';
import { getPendingSurveys, syncPendingSurveys } from '../lib/offline';
import { BrandBar, BrandFooter, BrandLogo, BRAND } from '../components/brand';

function DashboardInner() {
  const [name, setName] = useState('Panchayat');
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState(0);
  const [connected, setConnected] = useState<boolean | null>(null);

  async function load() {
    const { data: session, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('Unable to verify the current mobile session:', sessionError);
      router.replace('/');
      return;
    }
    const user = session.session?.user;
    if (!user) {
      router.replace('/');
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('panchayat_id')
      .eq('id', user.id)
      .single();
    if (profileError || !profile?.panchayat_id) {
      router.replace('/');
      return;
    }

    const { data: panchayat, error: panchayatError } = await supabase
      .from('panchayats')
      .select('name,is_active')
      .eq('id', profile.panchayat_id)
      .single();
    if (panchayatError) {
      console.error('Unable to load Panchayat details:', panchayatError);
      return;
    }
    if (!panchayat?.is_active) {
      await supabase.auth.signOut();
      router.replace('/');
      return;
    }
    if (panchayat) setName(panchayat.name);

    const { count: surveyCount, error: surveyError } = await supabase
      .from('surveys')
      .select('id', { count: 'exact', head: true })
      .eq('panchayat_id', profile.panchayat_id)
      .eq('sync_status', 'uploaded');
    if (surveyError) {
      console.error('Unable to load completed survey count:', surveyError);
      return;
    }
    setCount(surveyCount ?? 0);
    setPending((await getPendingSurveys(profile.panchayat_id)).length);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load().catch((error) => {
        console.error('Unable to load the Panchayat dashboard:', error);
      });
    }, 0);
    const unsubscribe = NetInfo.addEventListener((state) => {
      setConnected(state.isConnected);
      if (state.isConnected) {
        void syncPendingSurveys().then(() => load()).catch((error) => {
          console.error('Unable to synchronize pending surveys:', error);
        });
      }
    });
    void syncPendingSurveys().then(() => load()).catch((error) => {
      console.error('Unable to synchronize pending surveys:', error);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/');
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f3f5fc', padding: 22, paddingTop: 48 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={{ color: BRAND.red, fontWeight: '800', letterSpacing: 1 }}>WELCOME</Text>
          <Text style={{ fontSize: 26, fontWeight: '800', color: '#161a3a', marginTop: 4 }}>{name}</Text>
        </View>
        <Pressable onPress={logout} style={{ borderWidth: 1, borderColor: '#c5cce3', borderRadius: 8, padding: 10 }}>
          <Text style={{ color: '#3a4263', fontWeight: '700' }}>Logout</Text>
        </Pressable>
      </View>
      <View style={{ backgroundColor: 'white', borderRadius: 14, padding: 20, marginTop: 28, borderWidth: 1, borderColor: '#dfe4f4', borderLeftWidth: 6, borderLeftColor: BRAND.red }}>
        <Text style={{ color: '#6a7391' }}>Completed surveys</Text>
        <Text style={{ fontSize: 44, fontWeight: '900', color: '#1f4c97', marginTop: 4 }}>{count}</Text>
        {pending > 0 && <Text style={{ color: '#9a6a12', marginTop: 8 }}>Pending local submissions: {pending}</Text>}
        <Text style={{ color: connected ? '#1f4c97' : '#b04a3c', marginTop: 8 }}>
          {connected === null ? 'Checking connection...' : connected ? 'Online' : 'Offline'}
        </Text>
      </View>
      <Pressable
        onPress={() => router.push('/survey')}
        style={{ backgroundColor: BRAND.navy, borderBottomWidth: 4, borderBottomColor: BRAND.red, borderRadius: 12, padding: 18, alignItems: 'center', marginTop: 24 }}
      >
        <Text style={{ color: 'white', fontWeight: '800', fontSize: 17 }}>Start Survey</Text>
      </Pressable>
    </View>
  );
}

export default function Dashboard() {
  return (
    <View style={{ flex: 1, backgroundColor: BRAND.bg }}>
      <BrandBar />
      <View style={{ flex: 1 }}>
        <DashboardInner />
      </View>
      <BrandFooter />
    </View>
  );
}
