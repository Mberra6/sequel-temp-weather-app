import React, { useState } from "react";
import {
  View,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { images } from "../constants/index";
import Loading from "../components/Loading";
import { Sun, Snowflake } from 'lucide-react-native';

export default function HomeScreen() {
  const [city, setCity] = useState("");
  const [unit, setUnit] = useState<"C" | "F">("C");
  const [temperature, setTemperature] = useState<number | null>(null);
  const [apparentTemperature, setApparentTemperature] = useState<number | null>(null);
  const [displayCity, setDisplayCity] = useState<string | null>(null);
  const [displayCountry, setDisplayCountry] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const convertTemp = (value: number | null) => {
    if (value === null) return "Unavailable";
    if (!Number.isFinite(value)) return "Unavailable";
    if (unit === "C") return `${value}°C`;
    return `${Math.round((value * 9) / 5 + 32)}°F`;
  };

  const fetchTemperature = async () => {
    if (!city.trim()) {
      Alert.alert("Error", "Please enter a city");
      return;
    }

    setLoading(true);
    setTemperature(null);
    setApparentTemperature(null);
    setDisplayCity(null);
    setDisplayCountry(null);

    try {
      const url = `https://us-central1-sequel-temp-app.cloudfunctions.net/getCityTemperature?city=${encodeURIComponent(
        city
      )}`;

      const response = await fetch(url);
      let data: any = null;

      try {
        data = await response.json();
      } catch {
        Alert.alert("Error", "Unexpected server response");
        return;
      }

      if (!response.ok) {
        const message = data?.error || `Request failed (${response.status})`;
        Alert.alert("Error", message);
        return;
      }

      // Store returned weather data safely
      setTemperature(
        typeof data.temperature === "number" ? data.temperature : null
      );
      setApparentTemperature(
        typeof data.apparentTemperature === "number" ? data.apparentTemperature : null
      );
      setDisplayCountry(data.country ?? null);
      setDisplayCity(data.city ?? null);

    } catch (error) {
      Alert.alert("Error", "Failed to reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="bg-black h-full">
      <StatusBar style="light" backgroundColor="black" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, height: '100%', paddingHorizontal: 24, paddingTop: 40, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View className="w-full justify-center items-center">
          <Image
            source={images.logo}
            className="w-[160px] h-[160px]"
            resizeMode="contain"
          />
        </View>

        {/* Title */}
        <Text className="text-3xl text-white font-bold mb-12 text-center">
          City Temperature Checker
        </Text>

        {/* Input */}
        <TextInput
          placeholder="Enter city name..."
          placeholderTextColor={"#aaa"}
          value={city}
          onChangeText={setCity}
          className="text-white text-xl border-b border-white px-4 py-3 mb-4"
        />

        {/* Button / Loader */}
        {loading ? (
          <View className="flex-row justify-center mt-5">
            <Loading size={65} />
          </View>
        ) : (
          <TouchableOpacity
            onPress={fetchTemperature}
            className="bg-[#072ae8] rounded-full mt-6 py-5"
          >
            <Text className="text-white font-bold text-lg text-center">
              Get Temperature
            </Text>
          </TouchableOpacity>
        )}

        {/* Weather Result Card */}
        {displayCity && (
          <View className="mt-10 px-6 py-5 rounded-xl bg-white/10 border border-white/20">
            {/* Top-right icon */}
            {typeof temperature === "number" && (
              <View className="absolute top-3 right-3">
                {temperature >= 15 ? (
                  <Sun color="red" size={30} />
                ) : (
                  <Snowflake color="#072ae8" size={30} />
                )}
              </View>
            )}
            {/* City + Country */}
            {displayCity && (
              <Text className="text-xl text-white font-semibold py-2 text-center">
                {displayCity}
                {displayCountry && displayCountry !== "Unknown" ? `, ${displayCountry}` : ""}
              </Text>
            )}

            {/* Unit toggle */}
            <TouchableOpacity
              onPress={() => setUnit(unit === "C" ? "F" : "C")}
              className="self-center px-4 py-2 mt-1 rounded-full bg-white/20 border border-white/30"
            >
              <Text className="text-white font-semibold">
                Show in °{unit === "C" ? "F" : "C"}
              </Text>
            </TouchableOpacity>

            {/* Temperature */}
            <View className="flex-row justify-center items-center py-2">
              <Text className="text-white text-lg font-bold">Temperature:</Text>
              <Text className="text-white text-lg font-semibold ml-3">{convertTemp(temperature)}</Text>
            </View>

            <View className="flex-row justify-center items-center py-2">
              <Text className="text-white text-lg font-bold">Feels like:</Text>
              <Text className="text-white text-lg font-semibold ml-3">
                  {convertTemp(apparentTemperature)}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
