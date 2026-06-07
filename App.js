import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';

import { StoreProvider, useStore } from './src/db/store';
import TodayScreen from './src/screens/TodayScreen';
import ActivitiesScreen from './src/screens/ActivitiesScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import { C } from './src/theme/colors';

// Keep splash screen visible until we explicitly hide it
SplashScreen.preventAutoHideAsync();

const Tab = createBottomTabNavigator();

const TAB_ICONS  = { TODAY: '⏱', ACTS: '☰', HISTORY: '📅' };
const TAB_LABELS = { TODAY: 'TODAY', ACTS: 'ACTS', HISTORY: 'HISTORY' };

function TabIcon({ name, focused }) {
  return (
    <View style={{ alignItems: 'center', gap: 3, width: 72 }}>
      <Text style={{ fontSize: 20 }}>{TAB_ICONS[name]}</Text>
      <Text
        numberOfLines={1}
        style={{ fontFamily: 'PressStart2P', fontSize: 6, color: focused ? C.yellow : C.text3 }}
      >
        {TAB_LABELS[name]}
      </Text>
    </View>
  );
}

function AppNavigator() {
  const { ready } = useStore();

  // Hide splash screen once store (AsyncStorage) is loaded
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: {
            backgroundColor: C.surface,
            borderTopWidth: 2,
            borderTopColor: C.border2,
            height: 64,
            paddingBottom: 10,
          },
          tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        })}
      >
        <Tab.Screen name="TODAY" component={TodayScreen} />
        <Tab.Screen name="ACTS" component={ActivitiesScreen} />
        <Tab.Screen name="HISTORY" component={HistoryScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    PressStart2P: PressStart2P_400Regular,
    Nunito: Nunito_400Regular,
    'Nunito-SemiBold': Nunito_600SemiBold,
    'Nunito-Bold': Nunito_700Bold,
    'Nunito-ExtraBold': Nunito_800ExtraBold,
  });

  // Fonts done — let AppNavigator decide when to drop the splash (after store loads too)
  // If fonts fail, hide splash anyway so the app isn't stuck
  useEffect(() => {
    if (fontsLoaded === false) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" backgroundColor={C.bg} />
        <AppNavigator />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const boot = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'PressStart2P', fontSize: 18, color: C.yellow, letterSpacing: 2 },
});
