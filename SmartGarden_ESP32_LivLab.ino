#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <ArduinoMqttClient.h>
#include <PubSubClient.h>
#include <WebServer.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_ADS1X15.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <HTTPClient.h>
#include <esp_task_wdt.h>
#include <esp_idf_version.h>
#include <time.h>
#include <atomic>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>

// ==================== KONFIGURASI KONEKSI ====================
// Konfigurasi mixer, Telegram dan API key disalin dari kode lama.
// TODO: lengkapi WiFi dan LivLab (termasuk sertifikat). Jangan publikasikan sketch ini.
#define WIFI_SSID "LivingLab"
#define WIFI_PASSWORD "LABTengah2026!"
#define LIVLAB_HOST "192.168.88.88"
#define LIVLAB_PORT 8884
#define LIVLAB_CLIENT_ID "esp32-yn-a"
#define LIVLAB_TOPIC "livinglab/smart-garden/smart-gardenA/smart-gardenA-exp-01/telemetry"
#define MIXER_HOST "192.168.88.88"
#define MIXER_PORT 1883
#define MIXER_USER ""
#define MIXER_PASSWORD ""
#define MIXER_TOPIC "smartgarden/relay/pengaduk_tandon/command"
#define TELEGRAM_BOT_TOKEN "8637650505:AAFYheqQhxmNJ-_MvMmz3iSgBpIrotXr5V8"
#define TELEGRAM_CHAT_ID "7741445556"
#define TELEGRAM_COOLDOWN_MS 300000UL
#define WDT_TIMEOUT_SEC 60
#define BATCH_API_KEY "d23086162210b0158fe37f784096954bc812760227b4b7a875ad7abae0c5e34b"
const char* LIVLAB_CA= R"PEM(-----BEGIN CERTIFICATE-----
MIIDizCCAnOgAwIBAgIUZa1YjXttDmIKZGJyZZ/PmXCSnswwDQYJKoZIhvcNAQEL
BQAwVTELMAkGA1UEBhMCSUQxHjAcBgNVBAoMFVJlc2VhcmNoIERhdGEgR2F0ZXdh
eTEmMCQGA1UEAwwdUmVzZWFyY2ggRGF0YSBHYXRld2F5IE1RVFQgQ0EwHhcNMjYx
MDA3MTY1MDEyWhcNMzYxMDA0MTY1MDEyWjBVMQswCQYDVQQGEwJJRDEeMBwGA1UE
CgwVUmVzZWFyY2ggRGF0YSBHYXRld2F5MSYwJAYDVQQDDB1SZXNlYXJjaCBEYXRh
IEdhdGV3YXkgTVFUVCBDQTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEB
AMwDLTbAd+tEiPdzJI1HkLkTVM7luGieUH1VV0uXlfgvXk9fw5baID9wxcoVtpI7
tjmJjxUrIQ7pg52upWRyZ/oYEts/3Z3ZyPxlX+GQgeO9g94lBP1YzQdE3j5mccqC
pqCE6C63jfh0h364SusNtGn/UtfGwq0FDaxjkM9lvbfzP6DGIwhIUvnQN15TWZvV
1zDnOw6fmKqo3LHDZ3ow187Z1GXNu9M7MKL/ZOA0gN38r7ENpWc1R43BFQLoD5QM
0IwnUYMbjD6GeTYDBd+FcyPLBOwen1U4w/NwwO3z01RlSdWt+i2aVyNV4mq0Ql1i
8Q3fIrc6fd1+j4fzmKf9yvMCAwEAAaNTMFEwHQYDVR0OBBYEFHdmF15j5T4CZiAD
+fWha32h/VlHMB8GA1UdIwQYMBaAFHdmF15j5T4CZiAD+fWha32h/VlHMA8GA1Ud
EwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAAYzKk5bmk8ikZOcjZYROGDV
x+w+zTAZ40tRO66JSxJjUV60QQzit7EPamCtzNrmS+V7324HCDeyzucngqDICFaH
HZPjle1KAcQKlPCPlt+nEczboEnzfc6Iofa5nPp4vXcQg6qD2ctRDBjHZIjpocZ5
cmRJvwuDsIcSxLXtdOiAfedN/NqpCpBIH8qmRgKTbWlKa8weCyQHhoZXLfQBudrr
8kuyRldT10HnydiwaQvQfdC1uJgl6XIxLGmbXAijy902lu4OiMXNEGCj6vWGqRkZ
WRDWLPnqmL7NXZA6/t/OWZGVXqLZkawC78L/Ak2kssmv40tHTUNj3/yWUp5xhIc=
-----END CERTIFICATE-----)PEM";

const char* LIVLAB_CERT= R"PEM(-----BEGIN CERTIFICATE-----
MIIDlzCCAn+gAwIBAgIRAKaw4iYf/DxiG+dNjj776C8wDQYJKoZIhvcNAQELBQAw
VTELMAkGA1UEBhMCSUQxHjAcBgNVBAoMFVJlc2VhcmNoIERhdGEgR2F0ZXdheTEm
MCQGA1UEAwwdUmVzZWFyY2ggRGF0YSBHYXRld2F5IE1RVFQgQ0EwHhcNMjYxMTE3
MDIwMzQ3WhcNMjgxMTE2MDIwMzQ3WjBCMQswCQYDVQQGEwJJRDEeMBwGA1UECgwV
UmVzZWFyY2ggRGF0YSBHYXRld2F5MRMwEQYDVQQDDAplc3AzMi15bi1hMIIBIjAN
BgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1wcNspSX355/1z5KE8gP1zZsRyvx
82MRfWr3eJT9dXPHiG4Q4uqviM6p1L8pOsDahrWzXH938crrXTb3WYGUeq5B3Qo6
QHGb+bryBJsb8jtgBq9PfkOM+kadCFxZzVa9fGTqU3GUs0wmIepPqreBHveIPQJd
vg2RVPq2U7sDijq0xfNT+D2ZrhwugkFc0Be4w7de24+EuR74fjKBxsRwK+q7mN9B
gAIJp20cTxSklwxso1pDTzsl5D7PGHJbnUP/ln3Z+kcyo14w7VQMKp9D2IC6u22s
p7M/ZKkhWv9FJGh7b2OMhrF7tdrBIkeFWdr5X5mvrWlkRWgegxcQi/PFDQIDAQAB
o3UwczAMBgNVHRMBAf8EAjAAMA4GA1UdDwEB/wQEAwIFoDATBgNVHSUEDDAKBggr
BgEFBQcDAjAdBgNVHQ4EFgQUQ1LT81FDMTakvaL93/A+LkxWUPEwHwYDVR0jBBgw
FoAUd2YXXmPlPgJmIAP59aFrfaH9WUcwDQYJKoZIhvcNAQELBQADggEBAHigsF+M
+HpUDcJIlAig3aoSZesNPwOIHGkGwK30gviv2igvuDQhIeTeGpN6s9euoqWMCMBy
uvugWjWrvewQ9rcxz3wf612zwztxATzgYLMrUOjeW1zNABvscLGnVkMOqqVLYswJ
FDDkQYs5iEWfUqeWHn4t0EAn7OV+vAT9pY35FfwCRnPy1Lng1qUQdMLPYEvdaBqA
llN0fpQkwgHf/7s5JQPHyH1NB7tpzh25pDUn5Sw+5s/K0D/TjeNXMpADl1Z8GbQj
6L7PQ4wB4G7HxQQ9gDhqpO1j92iv1ZOS7L0hSSABRZLC3OPkpgidkl7rPRkB+CgL
1u8gkQUV/2D90CM=
-----END CERTIFICATE-----)PEM";

const char* LIVLAB_KEY= R"PEM(-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDXBw2ylJffnn/X
PkoTyA/XNmxHK/HzYxF9avd4lP11c8eIbhDi6q+IzqnUvyk6wNqGtbNcf3fxyutd
NvdZgZR6rkHdCjpAcZv5uvIEmxvyO2AGr09+Q4z6Rp0IXFnNVr18ZOpTcZSzTCYh
6k+qt4Ee94g9Al2+DZFU+rZTuwOKOrTF81P4PZmuHC6CQVzQF7jDt17bj4S5Hvh+
MoHGxHAr6ruY30GAAgmnbRxPFKSXDGyjWkNPOyXkPs8YcludQ/+Wfdn6RzKjXjDt
VAwqn0PYgLq7baynsz9kqSFa/0UkaHtvY4yGsXu12sEiR4VZ2vlfma+taWRFaB6D
FxCL88UNAgMBAAECggEAH+k+ESiYOWmOU2U9HR5tq2S6QP22lIY5TEGZpF2IF+ws
yoR7IRHvJwB0l8we1EdWpvNEQQ/xvwJ8V4MWxkPCw0olICaqanHx0ef6jtBuH07M
e3F8/KINw/7Cw0DhWuXqjRF07RlIFivQ5OufExjUosHdiCBXxSLCVLg4Ysi4R8UU
90ZoNIFx34rmPjUgJr/Fp9tJ9HU0q/ZGcv5TTwHYtn+zCnr/KjQiHwy/+SrySSUA
mhQklHTukxy+Jgqd+ADGsuf8DMLOQYeaAxduVsanVh+NTAlSKiZx4njWjE/v51/m
ELej+wRySCdxKLyA4jgf/fCaaet1eYaeNgj0MK7aCQKBgQDrUG33x2MENIVehpj1
RFrwGL8zfe0j19o91BRMXWpi/cAsVwvHS0Rn3gpY7DC97FYWXtLNHB10owD1Q3F9
ACrpQmWdqO1nE04OMkdvETuMPw6Pz6BRmrvd/WZ3gGgRycrz0olmiF4O6Fc6bvhS
/KYCh1dzH4y2TGqSlVijTtxE9wKBgQDp7haqtZMV5XxWxWZvITD0eeG/qoOoftra
vjT+rlXmbSsZH3MZNQW+VyD8ZnIaQQZpqg6GWFjV1xRw16sCcmKprtUJ61wjJp/B
llHM/5GQ1YpLCzaimwg5olvaM7ORtQ9o9WeHDHm26FDm+osdIVNwSgDYah8GYsyY
mStj+665GwKBgQDlXG0DkZXiuGqy2xDmJ+1Xj1d2kix9vlxb3Ya3dGpI+LrCvUme
xK91aki9qeJMjLrQbTadc+UGFgfOCCHrTCmHWQ+A3/IegQOY9MsJ6EsZhTDlXeQP
BnpNgzvICSHnDMDEbZc9mHfNogu7ygRDpz0Mw+yqKrtVySArpmRSMYCjuwKBgQCK
AjTNMaI84M6iQoNUPLitAtr0QJy741sqgdyyBBgZgX5TrAIzdNyWlsCXJ7lZU9N8
sx8ukyCVx/X/PL1fDCy4/rQgzgHlmvvVMeHAl2ZBlDmqXEs3U09e8TJPYQEnjTIy
MdWKDwofpp9UJau829RmAsLM6o6zLcaWoIbAzdMe0QKBgDUmvdxQG5BVFy4BMoAB
lmb77zJqkJ8x57TUysexMB5/yRnL9GJN2VfJZfn3FNQUqY0nP6U/z5MPdjunjT9G
cvNjCQMkxemCg6PKtIRPvPPb1fk+DGNeHJt1Rl+axA+uOaRttRomY8gme4r25CXl
5WUpXJt452yMFj4/NtN/PXrp
-----END PRIVATE KEY-----)PEM";



#define SDA_PIN 21
#define SCL_PIN 19
#define ONE_WIRE_BUS 4
#define TRIG_PIN 13
#define ECHO_PIN 27
#define RELAY_POMPA_A 25
#define RELAY_POMPA_B 26
const uint8_t RELAY_ON = LOW;
const uint8_t RELAY_OFF = HIGH;
float TANK_HEIGHT_CM = 54.0f;
const float LOW_WATER_CM = 10.0f;

const unsigned long SAMPLE_INTERVAL_MS = 5000UL; // sampling setiap 5 detik
const uint8_t SAMPLE_COUNT = 60;
const unsigned long MIXING_MS = 30000UL;
const float TDS_TOLERANCE = 100.0f;
const float KP = 0.02f, KI = 0.001f, KD = 0.01f;
const float MAX_DOSING_SECONDS = 30.0f;

// Calibration constants
float V_TDS_LOW = 0.3620f, TDS_LOW = 170.0f, TEMP_LOW = 29.31f;
float V_TDS_HIGH = 2.3834f, TDS_HIGH = 1370.0f, TEMP_HIGH = 30.06f;
float V_PH7 = 0.9550f, V_PH4 = 1.4550f;

// ==================== PARAMETER KONEKSI RDG (RASPI) ====================
const unsigned long RECONNECT_INTERVAL_MS = 5000UL;      // Interval reconnect 5 detik
const unsigned long MQTT_KEEP_ALIVE_MS = 60000UL;        // Keep Alive 60 detik (dalam ms!)
const unsigned long MQTT_CONNECTION_TIMEOUT_MS = 10000UL;
const int LIVLAB_QOS = 1;
const int MAX_PUBLISH_RETRY = 3;

bool wifiConnected = false;
std::atomic<bool> livlabConnected{false};
unsigned long lastReconnectAttempt = 0;
std::atomic<uint32_t> publishSuccessCount{0};
std::atomic<uint32_t> publishFailCount{0};

// ==================== HARDWARE & NETWORK ====================
Adafruit_ADS1115 ads;
OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature temperatureSensor(&oneWire);
WiFiClientSecure livlabTLS;
MqttClient livlab(livlabTLS);
WiFiClient mixerTCP;
PubSubClient mixerMQTT(mixerTCP);
WebServer server(80);
Preferences batchPrefs;
// WAJIB: samakan dengan ESP32_API_KEY pada backend .env, gunakan token acak panjang.
// BATCH_API_KEY is defined in the connection configuration above.

// ==================== RUNTIME ====================
enum MachineState { STANDBY, DOSING, MIXING, MIXER_OFF_PENDING, MANUAL };
bool cyclePending=false, cyclePump=false, cycleMixer=false;
unsigned long actualPumpMs=0, manualStarted=0, manualLimit=0;
const unsigned MIN_VALID=54;
void prepareTelemetry();
void clearSamples();
void finishCycle(){ if(cyclePending){prepareTelemetry();cyclePending=false;} }
MachineState state = STANDBY;
bool batchConfigured = false;
bool batchActive = false;
bool autoDosingEnabled = false;
struct TelemetryPacket { char payload[2048]; char id[40]; };
QueueHandle_t telemetryQueue = nullptr;
std::atomic<bool> workerPending{false};
std::atomic<unsigned long> lastPublishOK{0};
unsigned long lastWindow=0;
unsigned long droppedEvents=0;
float phRef[4]={4,7,NAN,NAN}, phVolt[4]={1.455f,.955f,NAN,NAN};
int phPoints=2;
String calibrationTime[3];
int testMode=0; // 1 TDS, 2 pH, 3 temperature
unsigned long testStart=0, testLast=0;
unsigned testCount=0, testValid=0;
float testV[100], testT[100];
float resultV=NAN,resultT=NAN;
String testState="idle";
QueueHandle_t telegramQueue;
struct TelegramItem { char text[512]; };

long batchNumber = 0;
long plantingDate = 0;
uint8_t phase = 0;
float setpoint = 800.0f;

struct Reading { float tds, temp, ph, water; };
Reading sampleBuffer[SAMPLE_COUNT];
uint8_t sampleIndex = 0, sampleFilled = 0;
Reading avg = {NAN, NAN, NAN, NAN};
bool validTDS = false, validTemp = false, validPH = false, validWater = false;
int condition = 0; // Kelayakan operasi: 1=semua sensor valid dan air cukup
int nutrientCondition = 0; // Kualitas nutrisi: 1=TDS dalam setpoint +/- toleransi
float pidError = 0, pidOutput = 0, pidIntegral = 0, pidLastError = 0;
float telemetryError = 0; // TDS - setpoint, khusus metric LivLab
bool pidFirst = true;
unsigned long lastPidAt = 0;
unsigned long dosingStartedAt = 0, dosingDurationMs = 0;
unsigned long mixingStartedAt = 0, lastMixerOffTry = 0;
unsigned long lastSampleAt = 0;
unsigned long lastCycleCompletedAt = 0;
unsigned long lastDosingEvaluationAt = 0;
bool dosingEvaluationPending = false;
bool firstCycle = true;
unsigned long lastMixerTry = 0;
unsigned long lastTdsAlert = 0, lastWaterAlert = 0;
bool tdsAlertLatched = false, waterAlertLatched = false;
bool mixerOffPending = false;
bool mixerOnCommanded = false;
bool telemetryLastAcceptedByLibrary = false;
String pendingTelemetry;
String pendingEventId;
unsigned long pendingSince = 0;
unsigned long lastPublishTry = 0;
bool pendingEvent = false;
bool samplesPaused = false;

float phaseSetpoint(uint8_t p) { return p == 0 ? 800.0f : p == 1 ? 1000.0f : 1100.0f; }
void pumpsOff() {
  digitalWrite(RELAY_POMPA_A, RELAY_OFF);
  digitalWrite(RELAY_POMPA_B, RELAY_OFF);
}
void resetPID() {
  pidError = 0; pidOutput = 0; pidIntegral = 0; pidLastError = 0;
  pidFirst = true; lastPidAt = millis();
}

bool timeValid() {
  time_t now = time(nullptr);
  return now > 1704067200;
}
String timestampUTC() {
  time_t now = time(nullptr);
  struct tm t;
  gmtime_r(&now, &t);
  char out[32];
  strftime(out, sizeof(out), "%Y-%m-%dT%H:%M:%SZ", &t);
  return String(out);
}
String uuid4() {
  uint8_t b[16];
  for (int i = 0; i < 16; i += 4) {
    uint32_t x = esp_random();
    for (int j = 0; j < 4; ++j) b[i+j] = (x >> (j*8)) & 0xff;
  }
  b[6] = (b[6] & 15) | 0x40;
  b[8] = (b[8] & 63) | 0x80;
  char s[37];
  snprintf(s, sizeof(s), "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
    b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7],b[8],b[9],b[10],b[11],b[12],b[13],b[14],b[15]);
  return String(s);
}

// ==================== PENGELOLAAN KONEKSI WIFI, TLS & MQTT RDG ====================
void initWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.persistent(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.printf("\n[WIFI] Menghubungkan ke %s", WIFI_SSID);
  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - startAttempt < 15000UL)) {
    esp_task_wdt_reset();
    delay(250);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    wifiConnected = true;
    Serial.printf("\n[WIFI] Terhubung! IP: %s | RSSI: %d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
  } else {
    wifiConnected = false;
    Serial.println("\n[WIFI] Gagal saat startup, akan auto-reconnect di loop.");
  }
}

void initTLSAndLivlabMQTT() {
  if (!strlen(LIVLAB_CA) || !strlen(LIVLAB_CERT) || !strlen(LIVLAB_KEY)) {
    Serial.println("[TLS ERROR] Sertifikat LivLab belum lengkap!");
  } else {
    livlabTLS.setCACert(LIVLAB_CA);
    livlabTLS.setCertificate(LIVLAB_CERT);
    livlabTLS.setPrivateKey(LIVLAB_KEY);
    livlabTLS.setTimeout(10); // Timeout handshake TLS 10 detik
    Serial.println("[TLS] Sertifikat CA, Client Cert, dan Private Key dikonfigurasi.");
  }

  livlab.setId(LIVLAB_CLIENT_ID);
  livlab.setKeepAliveInterval(MQTT_KEEP_ALIVE_MS);         // 60000 ms (60 detik)
  livlab.setConnectionTimeout(MQTT_CONNECTION_TIMEOUT_MS); // 10000 ms (10 detik)
  livlab.setTxPayloadSize(2048);                           // Buffer besar untuk 18 metrik JSON
}

bool connectLivlab() {
  if (!strlen(LIVLAB_CA) || !strlen(LIVLAB_CERT) || !strlen(LIVLAB_KEY) || WiFi.status() != WL_CONNECTED || !timeValid()) {
    livlabConnected = false;
    return false;
  }
  if (livlab.connected()) {
    livlabConnected = true;
    return true;
  }

  Serial.printf("[LivLab] Menghubungkan ke RDG (%s:%u) ClientID='%s'...\n",
                LIVLAB_HOST, LIVLAB_PORT, LIVLAB_CLIENT_ID);

  if (!livlab.connect(LIVLAB_HOST, LIVLAB_PORT)) {
    livlabConnected = false;
    Serial.printf("[LivLab] Koneksi Gagal! connectError=%d\n", livlab.connectError());
    return false;
  }

  livlabConnected = true;
  Serial.println("[LivLab] Terhubung ke broker MQTT LivLab (ingestion belum terverifikasi)!");
  return true;
}

void connectMixerIfNeeded() {
  if (WiFi.status() != WL_CONNECTED || mixerMQTT.connected()) return;
  if (millis() - lastMixerTry < 5000UL) return;
  lastMixerTry = millis();
  Serial.printf("[Mixer] Connecting to %s:%u...\n", MIXER_HOST, MIXER_PORT);
  String id = "esp32-mixer-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  bool ok = strlen(MIXER_USER) ? mixerMQTT.connect(id.c_str(), MIXER_USER, MIXER_PASSWORD)
                               : mixerMQTT.connect(id.c_str());
  if (ok) {
    Serial.println("[Mixer] MQTT connected");
    mixerOffPending = true;
    lastMixerOffTry = 0;
  } else {
    Serial.printf("[Mixer] Connection FAILED | state=%d\n", mixerMQTT.state());
  }
}

void serviceNetwork() {
  unsigned long now = millis();

  // 1. Monitoring & Auto-Reconnect WiFi
  if (WiFi.status() != WL_CONNECTED) {
    if (wifiConnected) {
      Serial.println("[NETWORK] WiFi terputus! Menunggu reconnect...");
      wifiConnected = false;
    }
    if (now - lastReconnectAttempt >= RECONNECT_INTERVAL_MS) {
      lastReconnectAttempt = now;
      Serial.println("[WIFI] Mencoba menghubungkan ulang WiFi...");
      WiFi.disconnect();
      WiFi.reconnect();
    }
    return;
  } else if (!wifiConnected) {
    wifiConnected = true;
    Serial.printf("[WIFI] Kembali terhubung! IP: %s | RSSI: %d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
  }

  // 3. Monitoring MQTT Mixer (Port 1883)
  connectMixerIfNeeded();
  if (mixerMQTT.connected()) mixerMQTT.loop();
}

// ==================== MIXER & ACTUATOR CONTROL ====================
bool sendMixerCommand(bool on) {
  if (!mixerMQTT.connected()) return false;
  bool sent = mixerMQTT.publish(MIXER_TOPIC, on ? "0" : "1", false);
  Serial.printf("[Mixer] command %s: %s\n", on ? "ON" : "OFF", sent ? "published" : "FAILED");
  return sent;
}
void requestMixerOff() {
  mixerOffPending = true;
  lastMixerOffTry = 0;
}
void serviceMixerOff() {
  if (!mixerOffPending || !mixerMQTT.connected()) return;
  if (lastMixerOffTry && millis() - lastMixerOffTry < 1000UL) return;
  lastMixerOffTry = millis();
  if (sendMixerCommand(false)) {
    mixerOffPending = false;
    mixerOnCommanded = false;
    if (state == MIXER_OFF_PENDING) { state = STANDBY; finishCycle(); lastSampleAt=millis(); }
  }
}
void stopAll(const char* reason) {
  if(state==DOSING) actualPumpMs=millis()-dosingStartedAt;
  autoDosingEnabled = false;
  dosingEvaluationPending = false;
  pumpsOff();
  requestMixerOff();
  state = MIXER_OFF_PENDING;
  finishCycle();
  resetPID();
  Serial.printf("[STOP] %s\n", reason);
}

// ==================== TELEGRAM ALERTS ====================
String urlEncode(const String& in) {
  const char* hex = "0123456789ABCDEF";
  String out; out.reserve(in.length()*3);
  for (size_t i=0; i<in.length(); ++i) {
    uint8_t c = (uint8_t)in[i];
    if (isalnum(c) || c=='-' || c=='_' || c=='.' || c=='~') out += (char)c;
    else if (c==' ') out += '+';
    else { out += '%'; out += hex[c>>4]; out += hex[c&15]; }
  }
  return out;
}
bool telegramReady() {
  return WiFi.status() == WL_CONNECTED && timeValid() &&
    strcmp(TELEGRAM_BOT_TOKEN, "ISI_BOT_TOKEN") != 0 &&
    strcmp(TELEGRAM_CHAT_ID, "ISI_CHAT_ID") != 0;
}
bool sendTelegramHTTP(const String& message) {
  if (!telegramReady()) return false;
  WiFiClientSecure client;
  client.setInsecure();
  client.setTimeout(4000);
  HTTPClient http;
  String url = "https://api.telegram.org/bot" + String(TELEGRAM_BOT_TOKEN) + "/sendMessage";
  if (!http.begin(client, url)) return false;
  http.setTimeout(4000);
  http.addHeader("Content-Type", "application/x-www-form-urlencoded");
  String body = "chat_id=" + urlEncode(TELEGRAM_CHAT_ID) + "&text=" + urlEncode(message);
  int status = http.POST(body);
  http.end();
  Serial.printf("[Telegram] HTTP %d\n", status);
  return status == 200;
}
bool sendTelegram(const String& message){
  TelegramItem item{}; message.toCharArray(item.text,sizeof(item.text));
  return telegramQueue && xQueueSend(telegramQueue,&item,0)==pdTRUE;
}
void telegramWorker(void*){TelegramItem item; for(;;){if(xQueueReceive(telegramQueue,&item,portMAX_DELAY)==pdTRUE){sendTelegramHTTP(String(item.text));}}}
void evaluateAlerts() {
  if (validTDS && batchConfigured) {
    bool outside = avg.tds < setpoint-TDS_TOLERANCE || avg.tds > setpoint+TDS_TOLERANCE;
    if (!outside) tdsAlertLatched = false;
    else if (!tdsAlertLatched || millis()-lastTdsAlert >= TELEGRAM_COOLDOWN_MS) {
      String msg = "PERINGATAN TDS " + String(avg.tds < setpoint-TDS_TOLERANCE ? "RENDAH" : "TINGGI") +
        "\nTDS: " + String(avg.tds, 0) + " ppm\nSetpoint: " + String(setpoint, 0) +
        " ppm\nBatas aman: " + String(setpoint-100,0) + " - " + String(setpoint+100,0) + " ppm";
      if (sendTelegram(msg)) { tdsAlertLatched = true; lastTdsAlert = millis(); }
    }
  }
  if (validWater) {
    bool low = avg.water <= LOW_WATER_CM;
    if (!low) waterAlertLatched = false;
    else if (!waterAlertLatched || millis()-lastWaterAlert >= TELEGRAM_COOLDOWN_MS) {
      if (sendTelegram("PERINGATAN AIR RENDAH\nKetinggian air: " + String(avg.water,1) + " cm\nBatas: 10 cm")) {
        waterAlertLatched = true; lastWaterAlert = millis();
      }
    }
  }
}

// ==================== SENSORS ====================
float readTemperature() {
  temperatureSensor.requestTemperatures();
  float c = temperatureSensor.getTempCByIndex(0);
  if (c == DEVICE_DISCONNECTED_C || !isfinite(c) || c < -20 || c > 80) {
    static unsigned long lastFallbackLog = 0;
    if (lastFallbackLog == 0 || millis() - lastFallbackLog >= 60000UL) {
      Serial.println("[TEMP] DS18B20 invalid; no fallback");
      lastFallbackLog = millis();
    }
    return NAN;
  }
  return c;
}
float readTDS(float temp) {
  (void)temp; // Suhu tetap dikirim sebagai metrik terpisah.
  int16_t raw = ads.readADC_SingleEnded(0);
  float volts = ads.computeVolts(raw);
  Serial.printf("[TDS RAW] ADC=%d | Voltage=%.4f V\n", raw, volts);
  // Sinyal nol/negatif tidak boleh memicu dosing.
  if (raw <= 0 || !isfinite(volts) || V_TDS_HIGH <= V_TDS_LOW) return NAN;
  float slope = (TDS_HIGH-TDS_LOW)/(V_TDS_HIGH-V_TDS_LOW);
  float result = TDS_LOW + slope*(volts-V_TDS_LOW);
  return isfinite(result) && result >= 0 ? result : NAN;
}
float readPH() {
  float volts = ads.computeVolts(ads.readADC_SingleEnded(2));
  int k=0;
  while(k<phPoints-2 && volts<phVolt[k+1]) k++;
  float pH=phRef[k]+(volts-phVolt[k])*(phRef[k+1]-phRef[k])/(phVolt[k+1]-phVolt[k]);
  return isfinite(pH) && pH>=0 && pH<=14 ? pH : NAN;
}
float readWater() {
  digitalWrite(TRIG_PIN, LOW); delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long us = pulseIn(ECHO_PIN, HIGH, 50000UL);
  if (!us) return NAN;
  float height = TANK_HEIGHT_CM - us*0.0343f/2.0f;
  return height >= 0 && height <= TANK_HEIGHT_CM ? height : NAN;
}
float averageValid(uint8_t field) {
  float sum=0; int count=0;
  for (int i=0;i<SAMPLE_COUNT;i++) {
    float x = field==0 ? sampleBuffer[i].tds : field==1 ? sampleBuffer[i].temp :
              field==2 ? sampleBuffer[i].ph : sampleBuffer[i].water;
    if (isfinite(x)) { sum+=x; count++; }
  }
  return count >= MIN_VALID ? sum/count : NAN;
}

void clearSamples();
void prepareTelemetry();


void sampleSensors() {
  Reading r;
  r.temp=readTemperature(); r.tds=readTDS(r.temp);
  r.ph=readPH(); r.water=readWater();
  if (!isfinite(r.water)||r.water<=LOW_WATER_CM) Serial.println("[Safety] Water invalid/low; dosing inhibited until safe window");
  sampleBuffer[sampleIndex++] = r;
  Serial.printf("[Sample %u/60] TDS %.0f, Temp %.0f, pH %.0f, Water %.0f\n",
    sampleIndex,r.tds,r.temp,r.ph,r.water);
  if (sampleIndex < SAMPLE_COUNT) return;
  sampleIndex=0; sampleFilled=SAMPLE_COUNT;
  lastCycleCompletedAt=millis(); firstCycle=false;
  bool evaluateDosingNow = autoDosingEnabled;
  cyclePump=cycleMixer=false; actualPumpMs=0;
  dosingEvaluationPending = false;
  avg.tds=averageValid(0); avg.temp=averageValid(1);
  avg.ph=averageValid(2); avg.water=averageValid(3);
  validTDS=isfinite(avg.tds); validTemp=isfinite(avg.temp);
  validPH=isfinite(avg.ph); validWater=isfinite(avg.water);
  condition=validTDS && validTemp && validPH && validWater && avg.water>LOW_WATER_CM ? 1:0;
  if(!isfinite(r.tds)||!isfinite(r.temp)||!isfinite(r.ph)||!isfinite(r.water)||r.water<=LOW_WATER_CM) condition=0;
  for(int i=0;i<SAMPLE_COUNT;i++) if(isfinite(sampleBuffer[i].water)&&sampleBuffer[i].water<=LOW_WATER_CM) condition=0;
  nutrientCondition = condition==1 && batchConfigured &&
    avg.tds >= setpoint-TDS_TOLERANCE && avg.tds <= setpoint+TDS_TOLERANCE ? 1:0;
  Serial.printf("[Average] TDS %.0f | Temp %.0f | pH %.0f | Water %.0f | sensor_ok=%d | nutrient_normal=%d\n",
    avg.tds,avg.temp,avg.ph,avg.water,condition,nutrientCondition);
  evaluateAlerts();
  if (autoDosingEnabled && condition!=1) { resetPID(); Serial.println("[PID SKIP] Unsafe sensor window; START retained"); }

  telemetryError = validTDS ? avg.tds - setpoint : 0;
  if (validTDS && batchConfigured) {
    pidError=setpoint-avg.tds;
    if (evaluateDosingNow && avg.tds < setpoint-TDS_TOLERANCE && autoDosingEnabled && condition==1 && state==STANDBY &&
        !mixerOffPending && mixerMQTT.connected()) {
      unsigned long now=millis();
      float dt=max(0.001f,(now-lastPidAt)/1000.0f);
      pidIntegral=constrain(pidIntegral+pidError*dt,-500.0f,500.0f);
      float derivative=pidFirst?0:(pidError-pidLastError)/dt;
      pidFirst=false; pidLastError=pidError; lastPidAt=now;
      pidOutput=constrain(KP*pidError+KI*pidIntegral+KD*derivative,0.0f,MAX_DOSING_SECONDS);
    } else {
      pidOutput=0;
      if (avg.tds >= setpoint-TDS_TOLERANCE) resetPID();
    }
  } else { pidError=0; pidOutput=0; }
  Serial.printf("[PID] error LivLab=%.0f ppm | error kontrol=%.0f ppm | output=%.0f s | batch=%d\n",telemetryError,pidError,pidOutput,batchActive);

  cyclePending=true;

  if (evaluateDosingNow && pidOutput>0 && autoDosingEnabled && condition==1 && state==STANDBY &&
      mixerMQTT.connected() && !mixerOffPending) {
    dosingDurationMs=(unsigned long)(pidOutput*1000.0f);
    dosingStartedAt=millis();
    digitalWrite(RELAY_POMPA_A,RELAY_ON);
    digitalWrite(RELAY_POMPA_B,RELAY_ON);
    state=DOSING; cyclePump=true;
    Serial.printf("[Dosing] Pumps ON for %lu ms\n",dosingDurationMs);
  }
  else { Serial.printf("[PID SKIP] enabled=%d safe=%d mixer=%d pending=%d TDS=%.1f threshold=%.1f\n",autoDosingEnabled,condition,mixerMQTT.connected(),mixerOffPending,avg.tds,setpoint-TDS_TOLERANCE); finishCycle(); }
  samplesPaused=false;
}

void controlActuators() {
  if(state==MANUAL && (millis()-manualStarted>=manualLimit || WiFi.status()!=WL_CONNECTED || !mixerMQTT.connected())) { stopAll("Manual timeout/disconnect"); clearSamples(); }
  if (state == DOSING && millis()-dosingStartedAt >= dosingDurationMs) {
    pumpsOff(); actualPumpMs=millis()-dosingStartedAt;
    Serial.println("[Dosing] Pumps OFF");
    if (autoDosingEnabled && mixerMQTT.connected() && !mixerOffPending && sendMixerCommand(true)) {
      mixerOnCommanded=true; cycleMixer=true;
      mixingStartedAt=millis();
      state=MIXING;
    } else {
      requestMixerOff();
      state=MIXER_OFF_PENDING;
      Serial.println("[Mixer] ON not confirmed; waiting for OFF publish"); finishCycle();
    }
  }
  if (state == MIXING && millis()-mixingStartedAt >= MIXING_MS) {
    requestMixerOff();
    state=MIXER_OFF_PENDING;
    finishCycle();
  }
  serviceMixerOff();
}

// ==================== LIVLAB 18 METRICS & PUBLISH WITH RETRY ====================
void addMetric(JsonArray metrics,const char* name,double value,const char* unit) {
  JsonObject m=metrics.add<JsonObject>();
  m["name"]=name; m["unit"]=unit;
  // Bulatkan hanya nilai yang dikirim; data internal sensor/PID tetap float.
  if (isfinite(value)) m["value"]=(int32_t)lround(value);
  else m["value"]=0;
}
int calculateAgeDays() {
  if (!batchConfigured || !timeValid()) return 0;
  int y=plantingDate/10000, m=(plantingDate/100)%100, d=plantingDate%100;
  struct tm planted={}; planted.tm_year=y-1900; planted.tm_mon=m-1; planted.tm_mday=d;
  planted.tm_isdst=0;
  time_t epoch=mktime(&planted);
  if (epoch<0) return 0;
  long age=(long)((time(nullptr)-epoch)/86400);
  return (int)constrain(age,0L,3650L);
}

void prepareTelemetry() {
  if (!timeValid()) { Serial.println("[LivLab] Clock not synced, telemetry cannot be timestamped"); return; }
  JsonDocument doc;
  String pendingEventId=uuid4();
  doc["schema_version"]="1.0"; doc["event_id"]=pendingEventId;
  doc["unit_id"]="smart-garden"; doc["source_id"]="smart-gardenA";
  doc["experiment_id"]="smart-gardenA-exp-01";
  doc["device_id"]="esp32-smart-gardenA-01";
  doc["message_type"]="telemetry"; doc["event_timestamp"]=timestampUTC();
  JsonArray metrics=doc["metrics"].to<JsonArray>();
  addMetric(metrics,"tds",validTDS?avg.tds:0,"ppm");
  addMetric(metrics,"Suhu",validTemp?avg.temp:0,"°C");
  addMetric(metrics,"PH",validPH?avg.ph:0,"pH");
  addMetric(metrics,"Water level",validWater?avg.water:0,"cm");
  addMetric(metrics,"fase_pertumbuhan",batchConfigured?phase:0,"code");
  addMetric(metrics,"setpoint",setpoint,"ppm");
  addMetric(metrics,"error",telemetryError,"ppm");
  addMetric(metrics,"output_pid",pidOutput,"code");
  addMetric(metrics,"status_pompa_a",cyclePump?1:0,"code");
  addMetric(metrics,"status_pompa_b",cyclePump?1:0,"code");
  addMetric(metrics,"status_pengaduk",cycleMixer?1:0,"code");
  addMetric(metrics,"durasi_pompa",actualPumpMs/1000.0,"detik");
  addMetric(metrics,"kondisi_sistem",nutrientCondition,"code"); // 1=normal TDS, 0=di luar toleransi / sensor tidak valid
  addMetric(metrics,"nama_batch",batchConfigured?batchNumber:0,"code");
  addMetric(metrics,"tanggal_tanam",batchConfigured?plantingDate:0,"tanggal");
  addMetric(metrics,"umur_tanaman",calculateAgeDays(),"hari");
  addMetric(metrics,"status batch",batchActive?0:1,"code"); // 0=Aktif, 1=Tidak Aktif
  addMetric(metrics,"response_time",0,"detik");

  TelemetryPacket packet{};
  if (!telemetryQueue || measureJson(doc) >= sizeof(packet.payload)) { droppedEvents++; return; }
  serializeJson(doc, packet.payload, sizeof(packet.payload));
  snprintf(packet.id, sizeof(packet.id), "%s", pendingEventId.c_str());
  if (xQueueSend(telemetryQueue, &packet, 0) != pdTRUE) { droppedEvents++; Serial.println("[LivLab] Queue full"); }
}

// MQTT LivLab hanya diakses oleh task ini; HTTP dan sampling tidak menunggu TLS.
void livlabWorker(void*) {
  TelemetryPacket packet{};
  bool pending=false;
  unsigned long lastTry=0;
  for (;;) {
    if (!pending && xQueueReceive(telemetryQueue, &packet, 0)==pdTRUE) { pending=true; workerPending=true; }
    if (WiFi.status()!=WL_CONNECTED) { if(livlab.connected()) livlab.stop(); livlabConnected=false; }
    else if (livlab.connected()) { livlab.poll(); livlabConnected=livlab.connected(); }
    if (millis()-lastTry>=RECONNECT_INTERVAL_MS) {
      lastTry=millis();
      if (!pending) { if(!livlab.connected()) connectLivlab(); }
      else if(strlen(LIVLAB_CA)&&strlen(LIVLAB_CERT)&&strlen(LIVLAB_KEY)&&WiFi.status()==WL_CONNECTED&&timeValid()) {
        for(int attempt=1;attempt<=MAX_PUBLISH_RETRY;attempt++) {
          if(!livlab.connected()&&!connectLivlab()) continue;
          size_t len=strlen(packet.payload);
          if(livlab.beginMessage(LIVLAB_TOPIC,(unsigned long)len,false,LIVLAB_QOS)==1) {
            size_t written=livlab.print(packet.payload);
            int endRes=livlab.endMessage();
            if(written==len&&endRes==1) { publishSuccessCount++; lastPublishOK=millis(); pending=false; workerPending=false; Serial.printf("[LivLab PUBLISH] SUKSES | EventID=%s\n",packet.id); break; }
          }
          if(attempt<MAX_PUBLISH_RETRY) { if(livlab.connected()) livlab.poll(); delay(250); }
        }
        if(pending) { publishFailCount++; livlab.stop(); livlabConnected=false; }
      }
    }
    delay(50);
  }
}

// ==================== LOCAL BATCH / WEB STATUS ====================
bool validDateNumber(long date) {
  int year=date/10000, month=(date/100)%100, day=date%100;
  if (year<2024 || year>2100 || month<1 || month>12 || day<1 || day>31) return false;
  struct tm t={}; t.tm_year=year-1900; t.tm_mon=month-1; t.tm_mday=day; t.tm_hour=12;
  time_t result=mktime(&t);
  return result != (time_t)-1 && t.tm_year==year-1900 && t.tm_mon==month-1 && t.tm_mday==day;
}
// ==================== DASHBOARD BATCH API ====================
// Tidak ada remote START: dosing harus diaktifkan secara lokal setelah cek keselamatan.
// API ini hanya untuk jaringan lokal tepercaya. Jangan lakukan port-forwarding.
bool batchAuthorized() {
  String key = server.header("X-API-Key");
  if (strlen(BATCH_API_KEY)<32 || key != String(BATCH_API_KEY)) {
    server.send(401,"application/json","{\"detail\":\"Unauthorized\"}");
    return false;
  }
  return true;
}
void saveBatchConfig() {
  batchPrefs.begin("batch",false);
  batchPrefs.putBool("configured",batchConfigured);
  batchPrefs.putLong("number",batchNumber);
  batchPrefs.putLong("date",plantingDate);
  batchPrefs.putUChar("phase",phase);
  batchPrefs.end();
}
void restoreBatchConfig() {
  batchPrefs.begin("batch",true);
  bool configured=batchPrefs.getBool("configured",false);
  long number=batchPrefs.getLong("number",0);
  long date=batchPrefs.getLong("date",0);
  uint8_t p=batchPrefs.getUChar("phase",0);
  batchPrefs.end();
  if (configured && number>0 && validDateNumber(date) && p<=2) {
    batchNumber=number; plantingDate=date; phase=p;
    setpoint=phaseSetpoint(phase); batchConfigured=true; batchActive=true;
  }
  batchActive=batchConfigured; autoDosingEnabled=false;
}
void handleBatchWrite() {
  if (!batchAuthorized()) return;
  if (!server.hasArg("plain")) {
    server.send(400,"application/json","{\"detail\":\"JSON body required\"}"); return;
  }
  JsonDocument doc;
  if (deserializeJson(doc,server.arg("plain"))) {
    server.send(400,"application/json","{\"detail\":\"Invalid JSON\"}"); return;
  }
  if (!doc["batch"].is<long>() || !doc["tanggal_tanam"].is<long>() || !doc["fase"].is<int>()) {
    server.send(422,"application/json","{\"detail\":\"batch, tanggal_tanam, fase must be integers\"}"); return;
  }
  long number=doc["batch"].as<long>();
  long date=doc["tanggal_tanam"].as<long>();
  int p=doc["fase"].as<int>();
  if (number<1 || number>999999 || !validDateNumber(date) || p<0 || p>2) {
    server.send(422,"application/json","{\"detail\":\"Invalid batch/date/phase\"}"); return;
  }
  // Satu batch konfigurasi aktif per ESP32. Mengganti batch lama menghentikan dosing.
  stopAll("Batch configured from dashboard");
  batchNumber=number; plantingDate=date; phase=(uint8_t)p;
  setpoint=phaseSetpoint(phase); batchConfigured=true; batchActive=true;
  saveBatchConfig(); clearSamples();
  server.send(200,"application/json","{\"ok\":true,\"detail\":\"Batch saved; dosing remains OFF. Activate locally after safety checks.\"}");
}
// Aktivasi remote terautentikasi: TIDAK melewati pemeriksaan keselamatan.
// Panggil hanya setelah operator memeriksa instalasi dan memastikan mixer aman.
bool canStartBatch() {
  return batchConfigured && batchActive && !autoDosingEnabled && !testMode && !mixerOffPending && state==STANDBY;
}
void handleBatchStart() {
  if (!batchAuthorized()) return;
  if (!canStartBatch()) {
    server.send(409,"application/json","{\"ok\":false,\"detail\":\"Not ready: check fresh samples, sensors, water, mixer, and standby state\"}");
    return;
  }
  resetPID(); autoDosingEnabled=true;
  dosingEvaluationPending=true; lastDosingEvaluationAt=millis();
  // Evaluasi dosing berdasarkan sampel BARU, tidak memakai hasil lama.
  samplesPaused=false; sampleFilled=0; sampleIndex=0;
  lastSampleAt=millis()-SAMPLE_INTERVAL_MS;
  Serial.println("[START] Auto dosing enabled via authenticated API");
  server.send(200,"application/json","{\"ok\":true,\"detail\":\"Batch active; evaluating fresh samples before dosing\"}");
}
void handleBatchStop() {
  if (!batchAuthorized()) return;
  stopAll("Dashboard STOP");
  server.send(200,"application/json","{\"ok\":true,\"detail\":\"Auto dosing stopped\"}");
}
void handleBatchDelete() {
  if (!batchAuthorized()) return;
  if (!batchConfigured) {
    server.send(404,"application/json","{\"detail\":\"No configured batch\"}"); return;
  }
  // Hanya boleh hapus batch yang sedang dikonfigurasi; histori LivLab tidak dihapus.
  String requested=server.arg("batch");
  if (requested != String(batchNumber)) {
    server.send(409,"application/json","{\"detail\":\"Batch is not the current ESP32 batch\"}"); return;
  }
  stopAll("Batch deleted from dashboard");
  batchConfigured=false; batchActive=false; batchNumber=0; plantingDate=0; phase=0; setpoint=phaseSetpoint(0);
  saveBatchConfig(); clearSamples();
  server.send(200,"application/json","{\"ok\":true,\"detail\":\"Configuration cleared; LivLab history retained\"}");
}
void handleSerial() {
  if (!Serial.available()) return;
  String line=Serial.readStringUntil('\n'); line.trim();
  String cmd=line; cmd.toUpperCase();
  if (cmd=="STOP") { stopAll("Serial STOP"); return; }
  if (cmd=="STATUS") {
    Serial.printf("Batch=%ld configured=%d active=%d phase=%u setpoint=%.0f state=%d mixerOffPending=%d samples=%u LivLab=%d mixer=%d ok=%lu fail=%lu\n",
      batchNumber,batchConfigured,batchActive,phase,setpoint,state,mixerOffPending,sampleFilled,
      livlabConnected.load(),mixerMQTT.connected(),(unsigned long)publishSuccessCount,(unsigned long)publishFailCount); return;
  }
  if (cmd.startsWith("BATCH ")) {
    long id=0,date=0; int p=-1;
    if (sscanf(line.c_str(),"BATCH %ld %ld %d",&id,&date,&p)==3 && id>0 && validDateNumber(date) && p>=0 && p<=2) {
      stopAll("New batch configuration");
      batchNumber=id; plantingDate=date; phase=(uint8_t)p;
      setpoint=phaseSetpoint(phase); batchConfigured=true; batchActive=true;
      Serial.printf("[Batch] %ld date=%ld phase=%d setpoint=%.0f; use START to activate\n",id,date,p,setpoint);
    } else Serial.println("Format: BATCH 3 20261118 0");
    return;
  }
  if (cmd.startsWith("PHASE ")) {
    int p=-1;
    if (sscanf(line.c_str(),"PHASE %d",&p)==1 && p>=0 && p<=2 && batchConfigured) {
      stopAll("Phase changed; manual restart required");
      phase=(uint8_t)p; setpoint=phaseSetpoint(phase);
      Serial.printf("[Phase] %d setpoint %.0f; use START\n",p,setpoint);
    } else Serial.println("Set BATCH first; PHASE 0/1/2");
    return;
  }
  if (cmd=="START") {
    if (!canStartBatch()) {
      Serial.println("[START] Denied: batch, 10 valid samples, water, mixer connectivity and OFF state required");
    } else {
      resetPID(); autoDosingEnabled=true;
      dosingEvaluationPending=true; lastDosingEvaluationAt=millis();
      samplesPaused=false; sampleFilled=0; sampleIndex=0;
      lastSampleAt=millis()-SAMPLE_INTERVAL_MS;
      Serial.println("[START] Auto dosing enabled; measuring fresh samples");
    }
    return;
  }
  Serial.println("Commands: BATCH <id> <YYYYMMDD> <phase>, PHASE <0..2>, START, STOP, STATUS");
}
void handleWebStatus() {
  JsonDocument d;
  d["batch_configured"]=batchConfigured;
  d["batch_active"]=batchActive; d["auto_dosing_enabled"]=autoDosingEnabled; d["queued_events"]=(telemetryQueue ? uxQueueMessagesWaiting(telemetryQueue) : 0) + (workerPending.load()?1:0); d["dropped_events"]=droppedEvents; d["last_publish_age_ms"]=millis()-lastPublishOK.load();
  d["dosing_check_interval_minutes"]=5;
  d["can_start"]=canStartBatch();
  d["batch_number"]=batchNumber;
  d["planting_date"]=plantingDate;
  d["umur_tanaman"]=calculateAgeDays();
  d["phase"]=phase;
  d["setpoint"]=(int32_t)lround(setpoint);
  d["error"]=(int32_t)lround(telemetryError);
  d["samples_ready"]=sampleFilled==SAMPLE_COUNT;
  d["tds"]=avg.tds;
  d["ph"]=avg.ph;
  d["temperature"]=avg.temp;
  d["water_level"]=avg.water;
  d["sensor_valid"]=condition==1;
  d["nutrient_normal"]=nutrientCondition==1;
  d["nutrient_status"]=!batchConfigured ? "NO_BATCH" : condition!=1 ? "SENSOR_INVALID" : avg.tds < setpoint-TDS_TOLERANCE ? "TDS_LOW" : avg.tds > setpoint+TDS_TOLERANCE ? "TDS_HIGH" : "NORMAL";
  d["pump_a_on"]=digitalRead(RELAY_POMPA_A)==RELAY_ON;
  d["pump_b_on"]=digitalRead(RELAY_POMPA_B)==RELAY_ON;
  d["pump_on"]=digitalRead(RELAY_POMPA_A)==RELAY_ON || digitalRead(RELAY_POMPA_B)==RELAY_ON;
  d["mixer_commanded_on"]=mixerOnCommanded;
  d["mixer_off_pending"]=mixerOffPending;
  d["livlab_connected"]=livlabConnected.load();
  d["mixer_connected"]=mixerMQTT.connected();
  d["livlab_publish_count"]=publishSuccessCount.load();
  d["livlab_publish_fail"]=publishFailCount.load();
  String s; serializeJsonPretty(d,s);
  server.send(200,"application/json",s);
}

// ==================== CALIBRATION ====================
void clearSamples(){sampleIndex=sampleFilled=0; condition=0; avg={NAN,NAN,NAN,NAN};lastSampleAt=millis();}
void configJson(JsonDocument &d){
  d["v_low"]=V_TDS_LOW;d["ppm_low"]=TDS_LOW;d["temp_low"]=TEMP_LOW;
  d["v_high"]=V_TDS_HIGH;d["ppm_high"]=TDS_HIGH;d["temp_high"]=TEMP_HIGH;
  d["tank_height"]=TANK_HEIGHT_CM;d["ph_points"]=phPoints;
  for(int i=0;i<phPoints;i++){d["ph_ref"][i]=phRef[i];d["ph_volt"][i]=phVolt[i];}
  for(int i=0;i<3;i++)d["updated"][i]=calibrationTime[i];
}
void replyJson(JsonDocument &d){String out;serializeJson(d,out);server.send(200,"application/json",out);}
bool number(JsonVariantConst v){return v.is<float>() && isfinite(v.as<float>());}
bool applyConfig(JsonDocument &d){
  const char* keys[]={"v_low","ppm_low","temp_low","v_high","ppm_high","temp_high","tank_height"};
  for(auto k:keys)if(!number(d[k]))return false;
  float vl=d["v_low"],pl=d["ppm_low"],tl=d["temp_low"],vh=d["v_high"],ph=d["ppm_high"],th=d["temp_high"],h=d["tank_height"];
  int n=d["ph_points"];
  if(vl<0||vh>4.096f||vh<=vl||pl<0||ph<=pl||tl<0||tl>60||th<0||th>60||h<=0||h>600||(n!=2&&n!=4))return false;
  float refs[4],volts[4];
  for(int i=0;i<n;i++){if(!number(d["ph_ref"][i])||!number(d["ph_volt"][i]))return false;refs[i]=d["ph_ref"][i];volts[i]=d["ph_volt"][i];if(refs[i]<0||refs[i]>14||volts[i]<0||volts[i]>4.096f||(i&&(refs[i]<=refs[i-1]||volts[i]>=volts[i-1]-.001f)))return false;}
  V_TDS_LOW=vl;TDS_LOW=pl;TEMP_LOW=tl;V_TDS_HIGH=vh;TDS_HIGH=ph;TEMP_HIGH=th;TANK_HEIGHT_CM=h;phPoints=n;
  for(int i=0;i<n;i++){phRef[i]=refs[i];phVolt[i]=volts[i];}return true;
}
bool saveCalibration(){JsonDocument d;configJson(d);String out;serializeJson(d,out);Preferences p;if(!p.begin("calibration",false))return false;bool ok=p.putString("config",out)==out.length();p.end();return ok;}
void loadCalibration(){Preferences p;if(!p.begin("calibration",true))return;String raw=p.getString("config","");p.end();JsonDocument d;if(!deserializeJson(d,raw)&&applyConfig(d))for(int i=0;i<3;i++)calibrationTime[i]=d["updated"][i].as<String>();}
void getCalibration(){if(!batchAuthorized())return;JsonDocument d;configJson(d);replyJson(d);}
void writeCalibration(){
 if(!batchAuthorized())return;
 if(autoDosingEnabled||testMode||state!=STANDBY||mixerOffPending){server.send(409,"text/plain","Stop dosing and tests first");return;}
 JsonDocument old,d;configJson(old);if(deserializeJson(d,server.arg("plain"))||!applyConfig(d)){server.send(422,"text/plain","Invalid calibration");return;}
 for(int i=0;i<3;i++)calibrationTime[i]=timeValid()?timestampUTC():"unknown";
 if(!saveCalibration()){applyConfig(old);for(int i=0;i<3;i++)calibrationTime[i]=old["updated"][i].as<String>();server.send(500,"text/plain","NVS write failed");return;}clearSamples();getCalibration();
}
void resetCalibration(){if(!batchAuthorized())return;if(autoDosingEnabled||testMode||state!=STANDBY||mixerOffPending){server.send(409,"text/plain","Not safe");return;}
 JsonDocument old;configJson(old);String sensor=server.arg("sensor");int k=-1;
 if(sensor=="tds"){V_TDS_LOW=.362f;TDS_LOW=170;TEMP_LOW=29.31f;V_TDS_HIGH=2.3834f;TDS_HIGH=1370;TEMP_HIGH=30.06f;k=0;}
 if(sensor=="ph"){phPoints=2;phRef[0]=4;phRef[1]=7;phVolt[0]=1.455f;phVolt[1]=.955f;k=1;}
 if(sensor=="water"){TANK_HEIGHT_CM=54;k=2;}if(k<0){server.send(422,"text/plain","Unknown sensor");return;}
 calibrationTime[k]=timeValid()?timestampUTC():"unknown";if(!saveCalibration()){applyConfig(old);for(int i=0;i<3;i++)calibrationTime[i]=old["updated"][i].as<String>();server.send(500,"text/plain","NVS write failed");return;}clearSamples();getCalibration();}
void testStatus(){if(!batchAuthorized())return;JsonDocument d;d["mode"]=testMode;d["state"]=testState;d["samples"]=testCount;d["valid_samples"]=testValid;d["remaining_seconds"]=testMode?max(0L,3600L-(long)((millis()-testStart)/1000)):0;d["mean_voltage"]=resultV;d["mean_temperature"]=resultT;replyJson(d);}
void startTest(){if(!batchAuthorized())return;if(testMode||autoDosingEnabled||state!=STANDBY||mixerOffPending){server.send(409,"text/plain","Stop dosing first");return;}String sensor=server.arg("sensor");int mode=sensor=="tds"?1:sensor=="ph"?2:sensor=="temperature"?3:0;if(!mode){server.send(422,"text/plain","Unknown sensor");return;}testMode=mode;testStart=testLast=millis();testCount=testValid=0;resultV=resultT=NAN;testState="running";clearSamples();testStatus();}
void stopTest(){if(!batchAuthorized())return;testMode=0;testState="cancelled";clearSamples();testStatus();}
void serviceTest(){if(!testMode)return;unsigned long now=millis();if(now-testLast>=5000UL && testCount<720){testLast+=5000UL;if(now-testLast>=5000UL)testLast=now;float t=readTemperature();float v=testMode==3?NAN:ads.computeVolts(ads.readADC_SingleEnded(testMode==1?0:2));testCount++;bool ok=testMode==3?isfinite(t):isfinite(v)&&v>=0&&(testMode!=1||isfinite(t));unsigned i=(testCount-1)%100;testV[i]=ok?v:NAN;testT[i]=ok?t:NAN;if(ok)testValid++;sendTelegram("Test "+String(testMode)+" #"+String(testCount)+" V="+String(v,4)+" T="+String(t,2)+" valid="+String(ok));}
 if(now-testStart>=3600000UL){float sv=0,st=0;unsigned nv=0,nt=0;for(unsigned i=0;i<min(testCount,100U);i++){if(isfinite(testV[i])){sv+=testV[i];nv++;}if(isfinite(testT[i])){st+=testT[i];nt++;}}resultV=nv==100?sv/nv:NAN;resultT=nt==100?st/nt:NAN;sendTelegram("Test selesai. Sampel="+String(testCount)+" valid="+String(testValid)+" rata-rata V="+String(resultV,4)+" T="+String(resultT,2));testMode=0;testState="completed";clearSamples();}}

// POST /api/actuators?device=pump_a|pump_b|mixer&on=0|1
// One manual actuator at a time; ON is bounded to 5 seconds (pump), 30 (mixer).
void handleManual(){
 if(!batchAuthorized())return;
 String device=server.arg("device"), on=server.arg("on");
 if((device!="pump_a"&&device!="pump_b"&&device!="mixer")||(on!="0"&&on!="1")){server.send(422,"application/json","{\"detail\":\"Invalid actuator or on\"}");return;}
 if(on=="0"){stopAll("Manual OFF");clearSamples();server.send(200,"application/json","{\"ok\":true}");return;}
 if(autoDosingEnabled||testMode||state!=STANDBY||mixerOffPending||!mixerMQTT.connected()){server.send(409,"application/json","{\"detail\":\"Stop auto dosing and wait for standby\"}");return;}
 float water=readWater();
 if(!isfinite(water)||water<=LOW_WATER_CM){server.send(409,"application/json","{\"detail\":\"Unsafe water level\"}");return;}
 clearSamples(); pumpsOff();
 if(device=="mixer") { if(!sendMixerCommand(true)){requestMixerOff();state=MIXER_OFF_PENDING;server.send(503,"application/json","{\"detail\":\"Mixer publish failed\"}");return;} mixerOnCommanded=true;manualLimit=30000UL; }
 else {digitalWrite(device=="pump_a"?RELAY_POMPA_A:RELAY_POMPA_B,RELAY_ON);manualLimit=5000UL;}
 manualStarted=millis();state=MANUAL;
 server.send(200,"application/json","{\"ok\":true}");
}
void setup() {
  Serial.begin(115200);
  telegramQueue=xQueueCreate(32,sizeof(TelegramItem));
  if(telegramQueue)xTaskCreate(telegramWorker,"telegram",8192,nullptr,1,nullptr);
  loadCalibration();
  Serial.setTimeout(50);
  delay(500);

  // Inisialisasi Watchdog Timer (kompatibel Arduino-ESP32 v2 & v3)
  #if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 0, 0)
    esp_task_wdt_config_t twdt_config = {
      .timeout_ms = WDT_TIMEOUT_SEC * 1000,
      .idle_core_mask = (1 << portNUM_PROCESSORS) - 1,
      .trigger_panic = true,
    };
    esp_task_wdt_reconfigure(&twdt_config);
  #else
    esp_task_wdt_init(WDT_TIMEOUT_SEC, true);
  #endif
  esp_task_wdt_add(NULL);
  Serial.printf("[WDT] Watchdog Timer aktif (%d detik).\n", WDT_TIMEOUT_SEC);

  pinMode(RELAY_POMPA_A,OUTPUT); pinMode(RELAY_POMPA_B,OUTPUT);
  pumpsOff();
  pinMode(TRIG_PIN,OUTPUT); pinMode(ECHO_PIN,INPUT);
  digitalWrite(TRIG_PIN,LOW);
  Wire.begin(SDA_PIN,SCL_PIN);
  if (!ads.begin()) {
    Serial.println("ADS1115 not detected; halted safely");
    while(true) { esp_task_wdt_reset(); delay(1000); }
  }
  ads.setGain(GAIN_ONE);
  temperatureSensor.begin(); temperatureSensor.setResolution(12);

  // 1. Hubungkan WiFi dengan Auto-Reconnect
  initWiFi();

  // 2. Sinkronisasi NTP (wajib untuk validasi sertifikat TLS & timestamp UTC)
  configTime(0, 0, "pool.ntp.org", "time.nist.gov", "time.google.com");
  Serial.print("[NTP] Sinkronisasi waktu");
  int ntpRetry = 0;
  while (!timeValid() && ntpRetry < 25) {
    esp_task_wdt_reset();
    Serial.print(".");
    delay(200);
    ntpRetry++;
  }
  if (timeValid()) {
    Serial.printf(" Berhasil! UTC: %s\n", timestampUTC().c_str());
  } else {
    Serial.println("\n[NTP] Belum sinkron saat startup, akan terus mencoba di background.");
  }

  // 3. Inisialisasi TLS & Koneksi Awal ke RDG Raspi
  initTLSAndLivlabMQTT();
  telemetryQueue=xQueueCreate(8,sizeof(TelemetryPacket));
  if(telemetryQueue && xTaskCreate(livlabWorker,"livlab",12288,nullptr,1,nullptr)!=pdPASS){vQueueDelete(telemetryQueue);telemetryQueue=nullptr;}
  if(!telemetryQueue) Serial.println("[LivLab] Worker initialization failed");

  mixerMQTT.setServer(MIXER_HOST,MIXER_PORT);
  restoreBatchConfig();
  const char* headerKeys[] = {"X-API-Key"};
  server.collectHeaders(headerKeys,1);
  server.on("/api/status",HTTP_GET,handleWebStatus);
  server.on("/api/batch",HTTP_POST,handleBatchWrite);
  server.on("/api/batch",HTTP_PUT,handleBatchWrite);
  server.on("/api/batch",HTTP_DELETE,handleBatchDelete);
  server.on("/api/batch/start",HTTP_POST,handleBatchStart);
  server.on("/api/batch/stop",HTTP_POST,handleBatchStop);
  server.on("/",HTTP_GET,[](){server.send(200,"text/plain","Auto Dosing LivLab. GET /api/status");});
  server.on("/api/dosing/start",HTTP_POST,handleBatchStart);
  server.on("/api/dosing/stop",HTTP_POST,handleBatchStop);
  server.on("/api/calibration/config",HTTP_GET,getCalibration);
  server.on("/api/calibration/config",HTTP_PUT,writeCalibration);
  server.on("/api/calibration/reset",HTTP_POST,resetCalibration);
  server.on("/api/calibration/start",HTTP_POST,startTest);
  server.on("/api/calibration/stop",HTTP_POST,stopTest);
  server.on("/api/calibration/status",HTTP_GET,testStatus);
  server.on("/api/actuators",HTTP_POST,handleManual);
  server.begin(); lastPublishOK=millis();
  lastSampleAt=millis()-SAMPLE_INTERVAL_MS;

  resetPID();
  requestMixerOff();
  Serial.println("Ready: Batch via dashboard; START via Serial atau POST /api/batch/start setelah pemeriksaan keselamatan.");
}

void loop(){
 esp_task_wdt_reset();
 if((state==DOSING||state==MIXING||state==MANUAL)&&(WiFi.status()!=WL_CONNECTED||!mixerMQTT.connected())) stopAll("Network disconnected");
 controlActuators();
 handleSerial(); server.handleClient(); controlActuators();
 if(state!=DOSING && state!=MIXING && state!=MANUAL)serviceNetwork();
 else if(mixerMQTT.connected())mixerMQTT.loop();
 controlActuators();
 if((state==MIXING||state==DOSING)&&!mixerMQTT.connected())stopAll("Mixer disconnected");
 if(testMode)serviceTest();
 else {
  if((state==STANDBY || (state==MIXER_OFF_PENDING && !cyclePending)) && millis()-lastSampleAt>=SAMPLE_INTERVAL_MS){lastSampleAt+=SAMPLE_INTERVAL_MS;if(millis()-lastSampleAt>=SAMPLE_INTERVAL_MS)lastSampleAt=millis();sampleSensors();}
 }
 delay(5);
}

