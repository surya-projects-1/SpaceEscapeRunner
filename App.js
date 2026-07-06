import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

const SHIP_WIDTH = 60;
const SHIP_HEIGHT = 60;
const SHIP_BOTTOM_OFFSET = 140;

const ASTEROID_SIZE = 44;
const MOVE_STEP = 30;
const FALL_SPEED = 8;
const TICK_INTERVAL = 50;

const HIGH_SCORE_KEY = '@space_escape_high_score';

export default function App() {
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const [shipX, setShipX] = useState(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2);
  const [asteroidX, setAsteroidX] = useState(
    Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE)
  );
  const [asteroidY, setAsteroidY] = useState(0);

  const shipXRef = useRef(shipX);
  useEffect(() => {
    shipXRef.current = shipX;
  }, [shipX]);

  // ---- ANIMATED VALUES (for smooth motion) ----
  const shipAnim = useRef(new Animated.Value(shipX)).current;
  const asteroidRotation = useRef(new Animated.Value(0)).current;
  const buttonPulse = useRef(new Animated.Value(1)).current;

  // Animate the ship sliding to its new X position instead of jumping
  useEffect(() => {
    Animated.timing(shipAnim, {
      toValue: shipX,
      duration: 150,
      useNativeDriver: false, // 'left' isn't supported by the native driver
    }).start();
  }, [shipX]);

  // Continuous slow spin for the asteroid, looping forever
  useEffect(() => {
    Animated.loop(
      Animated.timing(asteroidRotation, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  // Gentle pulsing glow on the Start button to draw attention
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(buttonPulse, {
          toValue: 1.06,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(buttonPulse, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const spin = asteroidRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // ---- LOAD HIGH SCORE ----
  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const savedValue = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        if (savedValue !== null) setHighScore(parseInt(savedValue, 10));
      } catch (error) {
        console.log('Failed to load high score:', error);
      }
    };
    loadHighScore();
  }, []);

  // ---- SAVE HIGH SCORE ----
  useEffect(() => {
    const saveHighScore = async () => {
      if (gameOver && score > highScore) {
        try {
          setHighScore(score);
          await AsyncStorage.setItem(HIGH_SCORE_KEY, score.toString());
        } catch (error) {
          console.log('Failed to save high score:', error);
        }
      }
    };
    saveHighScore();
  }, [gameOver]);

  const handleStartGame = () => {
    setScore(0);
    setGameOver(false);
    setShipX(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2);
    shipAnim.setValue(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2);
    setAsteroidY(0);
    setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
    setGameStarted(true);
  };

  const moveLeft = () => {
    setShipX((prevX) => Math.max(prevX - MOVE_STEP, 0));
  };

  const moveRight = () => {
    setShipX((prevX) => Math.min(prevX + MOVE_STEP, SCREEN_WIDTH - SHIP_WIDTH));
  };

  // ---- GAME LOOP ----
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    const gameLoop = setInterval(() => {
      setAsteroidY((prevY) => {
        const newY = prevY + FALL_SPEED;

        const shipTop = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET - SHIP_HEIGHT;
        const shipBottom = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET;
        const shipLeft = shipXRef.current;
        const shipRight = shipXRef.current + SHIP_WIDTH;

        const asteroidTop = newY;
        const asteroidBottom = newY + ASTEROID_SIZE;
        const asteroidLeft = asteroidX;
        const asteroidRight = asteroidX + ASTEROID_SIZE;

        const collided =
          asteroidRight > shipLeft &&
          asteroidLeft < shipRight &&
          asteroidBottom > shipTop &&
          asteroidTop < shipBottom;

        if (collided) {
          setGameOver(true);
          clearInterval(gameLoop);
          return newY;
        }

        if (newY > SCREEN_HEIGHT) {
          setScore((prevScore) => prevScore + 1);
          setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
          return 0;
        }

        return newY;
      });
    }, TICK_INTERVAL);

    return () => clearInterval(gameLoop);
  }, [gameStarted, gameOver, asteroidX]);

  return (
    <LinearGradient
      colors={['#0B0D2A', '#181B4D', '#2A1B4D']}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" />

      <Text style={styles.title}>Space Escape Runner</Text>

      <View style={styles.scoreRow}>
        <View style={styles.scoreBox}>
          <Text style={styles.scoreLabel}>SCORE</Text>
          <Text style={styles.scoreValue}>{score}</Text>
        </View>
        <View style={styles.scoreBox}>
          <Text style={styles.scoreLabel}>HIGH SCORE</Text>
          <Text style={styles.highScoreValue}>{highScore}</Text>
        </View>
      </View>

      {!gameOver && (
        <Animated.View style={{ transform: [{ scale: buttonPulse }] }}>
          <TouchableOpacity style={styles.button} onPress={handleStartGame} activeOpacity={0.8}>
            <Text style={styles.buttonText}>
              {gameStarted ? 'Restart Game' : 'Start Game'}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {gameOver && (
        <View style={styles.gameOverBox}>
          <Text style={styles.gameOverText}>💥 GAME OVER</Text>
          <Text style={styles.finalScoreText}>Final Score: {score}</Text>
          {score >= highScore && score > 0 && (
            <Text style={styles.newRecordText}>🏆 New High Score!</Text>
          )}
          <TouchableOpacity style={styles.button} onPress={handleStartGame} activeOpacity={0.8}>
            <Text style={styles.buttonText}>Restart Game</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameStarted && !gameOver && (
        <>
          {/* Asteroid */}
          <Animated.View
            style={[
              styles.asteroid,
              { left: asteroidX, top: asteroidY, transform: [{ rotate: spin }] },
            ]}
          >
            <View style={styles.craterOne} />
            <View style={styles.craterTwo} />
          </Animated.View>

          {/* Spaceship */}
          <Animated.View style={[styles.spaceship, { left: shipAnim }]}>
            <View style={styles.cockpit} />
            <View style={styles.nose} />
            <View style={styles.body} />
            <View style={styles.finLeft} />
            <View style={styles.finRight} />
            <View style={styles.thrusterGlow} />
          </Animated.View>

          {/* Controls */}
          <View style={styles.controls}>
            <TouchableOpacity style={styles.controlButton} onPress={moveLeft} activeOpacity={0.7}>
              <Text style={styles.controlButtonText}>◀</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.controlButton} onPress={moveRight} activeOpacity={0.7}>
              <Text style={styles.controlButtonText}>▶</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 28,
    textAlign: 'center',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0, 229, 255, 0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  scoreRow: {
    flexDirection: 'row',
    marginBottom: 26,
  },
  scoreBox: {
    backgroundColor: 'rgba(27, 30, 74, 0.7)',
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 18,
    alignItems: 'center',
    marginHorizontal: 8,
    minWidth: 120,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
  },
  scoreLabel: {
    color: '#8A8FCF',
    fontSize: 11,
    letterSpacing: 2,
    marginBottom: 6,
  },
  scoreValue: {
    color: '#00E5FF',
    fontSize: 38,
    fontWeight: 'bold',
  },
  highScoreValue: {
    color: '#FFD700',
    fontSize: 38,
    fontWeight: 'bold',
  },
  button: {
    backgroundColor: '#00E5FF',
    paddingVertical: 16,
    paddingHorizontal: 50,
    borderRadius: 30,
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 8,
  },
  buttonText: {
    color: '#0B0D2A',
    fontSize: 18,
    fontWeight: 'bold',
  },
  gameOverBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(27, 30, 74, 0.9)',
    padding: 26,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FF4D4D',
  },
  gameOverText: {
    color: '#FF4D4D',
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  finalScoreText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginBottom: 8,
  },
  newRecordText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },

  /* --- Asteroid --- */
  asteroid: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    borderRadius: ASTEROID_SIZE / 2,
    backgroundColor: '#9C6B45',
    borderWidth: 2,
    borderColor: '#5C3D22',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  craterOne: {
    position: 'absolute',
    top: 8,
    left: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#5C3D22',
    opacity: 0.6,
  },
  craterTwo: {
    position: 'absolute',
    bottom: 6,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#5C3D22',
    opacity: 0.5,
  },

  /* --- Spaceship --- */
  spaceship: {
    position: 'absolute',
    bottom: 140,
    width: SHIP_WIDTH,
    height: 70,
    alignItems: 'center',
  },
  cockpit: {
    position: 'absolute',
    top: 14,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#B3F5FF',
    zIndex: 2,
    borderWidth: 1,
    borderColor: '#00E5FF',
  },
  nose: {
    width: 0,
    height: 0,
    borderLeftWidth: 16,
    borderRightWidth: 16,
    borderBottomWidth: 22,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#DCE3F0',
  },
  body: {
    width: 28,
    height: 26,
    backgroundColor: '#F0F3FA',
    borderRadius: 8,
    marginTop: -2,
    borderWidth: 1,
    borderColor: '#B8C2D9',
  },
  finLeft: {
    position: 'absolute',
    bottom: 6,
    left: -12,
    width: 0,
    height: 0,
    borderTopWidth: 18,
    borderRightWidth: 16,
    borderTopColor: 'transparent',
    borderRightColor: '#FF6B4D',
  },
  finRight: {
    position: 'absolute',
    bottom: 6,
    right: -12,
    width: 0,
    height: 0,
    borderTopWidth: 18,
    borderLeftWidth: 16,
    borderTopColor: 'transparent',
    borderLeftColor: '#FF6B4D',
  },
  thrusterGlow: {
    position: 'absolute',
    bottom: -8,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFD500',
    shadowColor: '#FFA500',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },

  /* --- Controls --- */
  controls: {
    position: 'absolute',
    bottom: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '70%',
  },
  controlButton: {
    backgroundColor: 'rgba(27, 30, 74, 0.85)',
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.4)',
  },
  controlButtonText: {
    color: '#00E5FF',
    fontSize: 24,
    fontWeight: '700',
  },
});