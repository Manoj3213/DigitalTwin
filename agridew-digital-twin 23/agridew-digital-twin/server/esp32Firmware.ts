export function generateEsp32Sketch(config: {
  deviceId: string;
  httpEndpoint: string;
  mqttBroker: string;
  mqttTopic: string;
}): string {
  return `/*
 * AgriDew Digital Twin - ESP32 Field Node Firmware
 * Hardware: ESP32, DHT22, Capacitive Soil Moisture, HC-SR04 Ultrasonic,
 *           Solar & Battery Voltage Dividers, YF-S201 Flow Pulse Sensor,
 *           Irrigation Pump Relay, Peltier Condenser Relay.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <PubSubClient.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT22
#define SOIL_PIN 34
#define TRIG_PIN 5
#define ECHO_PIN 18
#define SOLAR_V_PIN 35
#define BATT_V_PIN 32
#define FLOW_PIN 19
#define PUMP_RELAY_PIN 26
#define PELTIER_RELAY_PIN 27

const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* SERVER_URL = "http://YOUR_SERVER_HOST:3000${config.httpEndpoint}";
const char* MQTT_BROKER = "${config.mqttBroker.replace('mqtt://', '').split(':')[0]}";
const char* MQTT_TOPIC = "${config.mqttTopic}";
const char* DEVICE_ID = "${config.deviceId}";

DHT dht(DHTPIN, DHTTYPE);
WiFiClient espClient;
PubSubClient mqtt(espClient);
volatile uint32_t flowPulseCount = 0;

void IRAM_ATTR onFlowPulse() {
  flowPulseCount++;
}

float readUltrasonicCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  return (duration * 0.0343) / 2.0;
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(FLOW_PIN, INPUT_PULLUP);
  pinMode(PUMP_RELAY_PIN, OUTPUT);
  pinMode(PELTIER_RELAY_PIN, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), onFlowPulse, RISING);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  mqtt.setServer(MQTT_BROKER, 1883);
}

void loop() {
  float tempC = dht.readTemperature();
  float humPct = dht.readHumidity();
  int soilRaw = analogRead(SOIL_PIN);
  float soilPct = constrain(map(soilRaw, 3200, 1200, 0, 100), 0, 100);
  float distCm = readUltrasonicCm();
  float tankPct = constrain((120.0 - distCm) / 100.0 * 100.0, 0.0, 100.0);
  float solarV = analogRead(SOLAR_V_PIN) * (3.3 / 4095.0) * 7.8;
  float battV = analogRead(BATT_V_PIN) * (3.3 / 4095.0) * 5.2;

  noInterrupts();
  uint32_t pulses = flowPulseCount;
  flowPulseCount = 0;
  interrupts();
  float flowLpm = pulses / 7.5;

  String payload = "{";
  payload += "\\"deviceId\\":\\"" + String(DEVICE_ID) + "\\",";
  payload += "\\"dht22TempC\\":" + String(tempC, 2) + ",";
  payload += "\\"dht22HumidityPct\\":" + String(humPct, 2) + ",";
  payload += "\\"soilMoistureRaw\\":" + String(soilRaw) + ",";
  payload += "\\"soilMoisturePct\\":" + String(soilPct, 1) + ",";
  payload += "\\"ultrasonicDistanceCm\\":" + String(distCm, 1) + ",";
  payload += "\\"tankLevelPct\\":" + String(tankPct, 1) + ",";
  payload += "\\"solarVoltageV\\":" + String(solarV, 2) + ",";
  payload += "\\"batteryVoltageV\\":" + String(battV, 2) + ",";
  payload += "\\"flowPulseLpm\\":" + String(flowLpm, 2) + ",";
  payload += "\\"pumpRelayConfirmed\\":" + String(digitalRead(PUMP_RELAY_PIN) == HIGH ? "true" : "false") + ",";
  payload += "\\"peltierRelayConfirmed\\":" + String(digitalRead(PELTIER_RELAY_PIN) == HIGH ? "true" : "false");
  payload += "}";

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "application/json");
    http.POST(payload);
    http.end();
  }

  if (mqtt.connected()) {
    mqtt.publish(MQTT_TOPIC, payload.c_str());
  }
  delay(5000);
}
`;
}
