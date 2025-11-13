// mqttDefaults.js - Single source of truth for MQTT default values
export const mqttDefaults = {
  // Connection basics
  host: "broker.NueraMQ.io",
  port: 8883,
  clientId: "", // Will be generated if empty
  username: "",
  password: "",

  // Security
  useTLS: true,
  sslSecure: true,
  certificateType: "Self",
  alpn: "",

  // Protocol settings
  mqttVersion: "5.0",
  connectTimeout: 10, // seconds
  keepAlive: 15, // seconds
  autoReconnect: true,
  reconnectPeriod: 4000, // ms
  cleanStart: true, // Clean Session

  // MQTT 5.0 specific
  sessionExpiryInterval: 0,
  receiveMaximum: 65535,
  maxPacketSize: 268435455,
  topicAliasMax: 0,
  requestResponseInfo: false,
  requestProblemInfo: false,

  // Last Will and Testament
  willTopic: "",
  willQoS: "0",
  willRetain: false,
  willPayload: "",
  payloadFormat: false,
  willDelayInterval: "",
  messageExpiryInterval: "",
  contentType: "",
  responseTopic: "",
  correlationData: "",
};
