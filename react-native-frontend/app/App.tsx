import React from 'react';
// Correctly importing primitives and styling tools from react-native
import { View, Text, StyleSheet, Button, SafeAreaView } from 'react-native';

/**
 * Main application component using React Native primitives and TypeScript.
 * This structure ensures the code compiles successfully in a React Native/Expo environment.
 */
const App = () => {
  const [message, setMessage] = React.useState<string>("Press the button below to confirm functionality.");

  const handlePress = () => {
    setMessage("Ariel's Expo App is functional! 🎉 The React Native core is working.");
  };

  return (
    // SafeAreaView is essential in React Native to keep content visible
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        
        <Text style={styles.title}>
          React Native App Check
        </Text>
        
        <Text style={styles.subtitle}>
          {message}
        </Text>

        <View style={styles.buttonContainer}>
          <Button 
            title="Confirm Operation" 
            onPress={handlePress} 
            color="#005f99" 
          />
        </View>

        <Text style={styles.footer}>
          Since you are using Expo Router, remember to use React Native components 
          in your app/_layout.tsx and app/index.tsx files!
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f0f4f8',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1a202c',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#4a5568',
    marginBottom: 30,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  buttonContainer: {
    marginTop: 10,
    width: '60%',
    borderRadius: 8,
    overflow: 'hidden', 
  },
  footer: {
    marginTop: 40,
    fontSize: 12,
    color: '#718096',
    textAlign: 'center',
    paddingHorizontal: 15,
  }
});

export default App;