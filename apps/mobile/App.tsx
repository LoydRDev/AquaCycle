import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import { API_URL, api, formatLiters, readableDate, Session, User } from "./src/api";
import { Badge, Button, Card, colors, ErrorNotice, Loading, SectionTitle } from "./src/ui";

type Dashboard = {
  tankLevelPercent: number;
  storedVolumeLiters: number;
  reusableTodayLiters: number;
  quality: { label: string; color: string };
  unresolvedAlerts: number;
};
type Reading = { flowRateLPM: number; volumeLiters: number; turbidityNTU: number; phLevel: number; temperatureC: number; readingTimestamp: string };
type Source = { sourceID: number; sourceName: string; sourceType: string; latest: Reading; quality: { label: string; color: string } };
type Recommendation = { recommendID: number; recommendationType: string; description: string; estimatedVolumeL: number; suitabilityScore: number; generatedAt: string; wasActedOn: boolean };
type Device = { deviceID: string; name: string; type: string; status: string; battery: number | null; firmware: string };

const homeownerTabs = ["Home", "Monitor", "Recommendations", "History", "Settings"] as const;
const adminTabs = ["Overview", "Users", "Devices", "Reports", "Maintenance"] as const;

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem("aquacycle_session").then((saved) => {
      if (saved) setSession(JSON.parse(saved));
      setRestoring(false);
    });
  }, []);

  async function signIn(next: Session) {
    await AsyncStorage.setItem("aquacycle_session", JSON.stringify(next));
    setSession(next);
  }

  async function logout() {
    await AsyncStorage.removeItem("aquacycle_session");
    setSession(null);
  }

  if (restoring) return <SafeAreaView style={screenStyles.center}><Loading /></SafeAreaView>;

  return (
    <SafeAreaView style={screenStyles.app}>
      <StatusBar style="dark" />
      {!session ? <AuthScreen onSignedIn={signIn} /> : session.user.userRole === "Administrator" ? (
        <AdminApp token={session.token} user={session.user} onLogout={logout} />
      ) : (
        <HomeownerApp token={session.token} user={session.user} onLogout={logout} />
      )}
    </SafeAreaView>
  );
}

function AuthScreen({ onSignedIn }: { onSignedIn: (session: Session) => void }) {
  const [register, setRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [householdAddress, setAddress] = useState("");
  const [email, setEmail] = useState("homeowner@aquacycle.app");
  const [password, setPassword] = useState("Water123!");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    try {
      setBusy(true);
      setError("");
      const session = await api<Session>(register ? "/auth/register" : "/auth/login", undefined, {
        method: "POST",
        body: JSON.stringify(register ? { fullName, householdAddress, email, password } : { email, password })
      });
      onSignedIn(session);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  function selectDemo(role: "homeowner" | "admin") {
    setRegister(false);
    setEmail(role === "admin" ? "admin@aquacycle.app" : "homeowner@aquacycle.app");
    setPassword(role === "admin" ? "Admin123!" : "Water123!");
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={authStyles.wrap}>
      <ScrollView contentContainerStyle={authStyles.content} keyboardShouldPersistTaps="handled">
        <View style={authStyles.logo}><Text style={authStyles.logoText}>AC</Text></View>
        <Text style={authStyles.title}>AquaCycle</Text>
        <Text style={authStyles.subtitle}>Smart greywater monitoring and reuse</Text>
        <Card style={authStyles.form}>
          <Text style={authStyles.formTitle}>{register ? "Create household account" : "Welcome back"}</Text>
          {register && <Field label="Full name" value={fullName} onChangeText={setFullName} />}
          {register && <Field label="Household address" value={householdAddress} onChangeText={setAddress} />}
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
          {error ? <Text style={authStyles.error}>{error}</Text> : null}
          <Button label={busy ? "Please wait..." : register ? "Register" : "Sign in"} disabled={busy} onPress={submit} />
          <Pressable onPress={() => setRegister(!register)} style={authStyles.link}>
            <Text style={authStyles.linkText}>{register ? "Already registered? Sign in" : "New household? Create account"}</Text>
          </Pressable>
        </Card>
        {!register && (
          <View style={authStyles.demo}>
            <Text style={authStyles.demoTitle}>Demo access</Text>
            <View style={authStyles.demoActions}>
              <Pressable onPress={() => selectDemo("homeowner")}><Text style={authStyles.demoLink}>Homeowner</Text></Pressable>
              <Pressable onPress={() => selectDemo("admin")}><Text style={authStyles.demoLink}>Administrator</Text></Pressable>
            </View>
            <Text style={authStyles.endpoint}>API: {API_URL}</Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field(props: ComponentProps<typeof TextInput> & { label: string }) {
  const { label, ...inputProps } = props;
  return (
    <View style={authStyles.field}>
      <Text style={authStyles.label}>{label}</Text>
      <TextInput {...inputProps} style={authStyles.input} placeholderTextColor={colors.muted} />
    </View>
  );
}

function Shell({ title, subtitle, tabs, selected, onSelect, children }: {
  title: string; subtitle: string; tabs: readonly string[]; selected: string; onSelect: (value: string) => void; children: ReactNode;
}) {
  return (
    <View style={screenStyles.app}>
      <View style={screenStyles.header}>
        <View>
          <Text style={screenStyles.eyebrow}>{subtitle}</Text>
          <Text style={screenStyles.title}>{title}</Text>
        </View>
        <View style={screenStyles.avatar}><Text style={screenStyles.avatarText}>{title.charAt(0)}</Text></View>
      </View>
      <ScrollView style={screenStyles.body} contentContainerStyle={screenStyles.bodyContent}>{children}</ScrollView>
      <View style={screenStyles.nav}>
        {tabs.map((tab) => (
          <Pressable key={tab} style={screenStyles.navItem} onPress={() => onSelect(tab)}>
            <Text style={[screenStyles.navLabel, selected === tab && screenStyles.navLabelActive]}>{tab}</Text>
            {selected === tab && <View style={screenStyles.navMarker} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function HomeownerApp({ token, user, onLogout }: { token: string; user: User; onLogout: () => void }) {
  const [tab, setTab] = useState<(typeof homeownerTabs)[number]>("Home");
  return (
    <Shell title={user.fullName.split(" ")[0] || "Home"} subtitle="Homeowner account" tabs={homeownerTabs} selected={tab} onSelect={(next) => setTab(next as typeof tab)}>
      {tab === "Home" && <DashboardScreen token={token} />}
      {tab === "Monitor" && <MonitoringScreen token={token} />}
      {tab === "Recommendations" && <RecommendationScreen token={token} />}
      {tab === "History" && <HistoryScreen token={token} />}
      {tab === "Settings" && <SettingsScreen token={token} user={user} onLogout={onLogout} />}
    </Shell>
  );
}

function DashboardScreen({ token }: { token: string }) {
  const { data, error } = useResource<Dashboard>("/dashboard", token);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  const tone = data.quality.color === "green" ? "good" : data.quality.color === "yellow" ? "caution" : "danger";
  return (
    <>
      <Card style={screenStyles.hero}>
        <Text style={screenStyles.heroLabel}>GREYWATER STORAGE</Text>
        <View style={screenStyles.gauge}>
          <Text style={screenStyles.gaugeNumber}>{data.tankLevelPercent}%</Text>
          <Text style={screenStyles.gaugeCaption}>{formatLiters(data.storedVolumeLiters)} stored</Text>
        </View>
        <Badge text={data.quality.label} tone={tone} />
      </Card>
      <View style={screenStyles.metrics}>
        <Metric label="Reusable today" value={formatLiters(data.reusableTodayLiters)} />
        <Metric label="New alerts" value={String(data.unresolvedAlerts)} />
      </View>
      <SectionTitle>Quick actions</SectionTitle>
      <View style={screenStyles.quickGrid}>
        {["Live Monitoring", "Recommendations", "Usage History", "Alerts & Settings"].map((label) => (
          <Card key={label} style={screenStyles.quickCard}><Text style={screenStyles.quickText}>{label}</Text></Card>
        ))}
      </View>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <Card style={screenStyles.metric}><Text style={screenStyles.metricValue}>{value}</Text><Text style={screenStyles.metricLabel}>{label}</Text></Card>;
}

function MonitoringScreen({ token }: { token: string }) {
  const { data, error, reload } = useResource<{ sources: Source[]; chart: Array<{ flowRateLPM: number }> }>("/monitoring", token, 9000);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  const max = Math.max(...data.chart.map((point) => point.flowRateLPM), 1);
  return (
    <>
      <SectionTitle action={<Pressable onPress={reload}><Text style={screenStyles.action}>Refresh</Text></Pressable>}>Real-time monitoring</SectionTitle>
      <Card>
        <Text style={screenStyles.caption}>Flow rate trend - recent readings</Text>
        <View style={screenStyles.chart}>
          {data.chart.slice(-12).map((point, index) => (
            <View key={index} style={[screenStyles.bar, { height: (point.flowRateLPM / max) * 72 + 8 }]} />
          ))}
        </View>
      </Card>
      {data.sources.map((source) => (
        <Card key={source.sourceID}>
          <View style={screenStyles.rowBetween}>
            <Text style={screenStyles.cardTitle}>{source.sourceName}</Text>
            <Badge text={source.quality.label} tone={source.quality.color === "green" ? "good" : "caution"} />
          </View>
          <Text style={screenStyles.caption}>{source.sourceType} source - updated {readableDate(source.latest.readingTimestamp)}</Text>
          <View style={screenStyles.sensorRow}>
            <Sensor value={`${source.latest.flowRateLPM} L/min`} label="Flow" />
            <Sensor value={`${source.latest.turbidityNTU} NTU`} label="Turbidity" />
            <Sensor value={`${source.latest.phLevel}`} label="pH" />
            <Sensor value={`${source.latest.temperatureC} C`} label="Temp" />
          </View>
        </Card>
      ))}
    </>
  );
}

function Sensor({ label, value }: { label: string; value: string }) {
  return <View style={screenStyles.sensor}><Text style={screenStyles.sensorValue}>{value}</Text><Text style={screenStyles.sensorLabel}>{label}</Text></View>;
}

function RecommendationScreen({ token }: { token: string }) {
  const { data, error, reload } = useResource<Recommendation[]>("/recommendations", token);
  const [message, setMessage] = useState("");
  async function activate(id: number) {
    const result = await api<{ message: string }>(`/recommendations/${id}/activate`, token, { method: "POST" });
    setMessage(result.message);
    reload();
  }
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <SectionTitle>Reuse recommendations</SectionTitle>
      {message ? <Card style={{ backgroundColor: "#E9FBF4" }}><Text style={{ color: colors.good }}>{message}</Text></Card> : null}
      {data.map((item) => (
        <Card key={item.recommendID}>
          <View style={screenStyles.rowBetween}>
            <Text style={screenStyles.cardTitle}>{item.recommendationType}</Text>
            <Text style={screenStyles.score}>{item.suitabilityScore}/5 suitable</Text>
          </View>
          <Text style={screenStyles.bodyText}>{item.description}</Text>
          <Text style={screenStyles.caption}>{formatLiters(item.estimatedVolumeL)} estimated - {readableDate(item.generatedAt)}</Text>
          <Button disabled={item.wasActedOn} label={item.wasActedOn ? "Valve activated" : "Activate automated valve"} onPress={() => activate(item.recommendID)} />
        </Card>
      ))}
    </>
  );
}

function HistoryScreen({ token }: { token: string }) {
  const { data, error } = useResource<{ treatments: Array<{ logID: number; treatmentType: string; volumeTreatedL: number; resultStatus: string; startTime: string }>; alerts: Array<{ alertID: number; title: string; message: string; severity: string; createdAt: string }> }>("/history", token);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <SectionTitle>Treatment history</SectionTitle>
      {data.treatments.map((log) => <Card key={log.logID}><View style={screenStyles.rowBetween}><Text style={screenStyles.cardTitle}>{log.treatmentType}</Text><Badge text={log.resultStatus} tone={log.resultStatus === "Passed" ? "good" : "caution"} /></View><Text style={screenStyles.caption}>{formatLiters(log.volumeTreatedL)} - {readableDate(log.startTime)}</Text></Card>)}
      <SectionTitle>Alerts</SectionTitle>
      {data.alerts.map((alert) => <Card key={alert.alertID}><Text style={screenStyles.cardTitle}>{alert.title}</Text><Text style={screenStyles.bodyText}>{alert.message}</Text><Text style={screenStyles.caption}>{readableDate(alert.createdAt)}</Text></Card>)}
    </>
  );
}

function SettingsScreen({ token, user, onLogout }: { token: string; user: User; onLogout: () => void }) {
  const { data, error, reload } = useResource<{ notifications: Record<string, boolean>; devices: Device[]; thresholds: Record<string, number> }>("/settings", token);
  async function change(key: string, value: boolean) {
    await api("/settings/notifications", token, { method: "PUT", body: JSON.stringify({ [key]: value }) });
    reload();
  }
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <SectionTitle>Profile</SectionTitle>
      <Card><Text style={screenStyles.cardTitle}>{user.fullName}</Text><Text style={screenStyles.bodyText}>{user.email}</Text><Text style={screenStyles.caption}>{user.householdAddress}</Text></Card>
      <SectionTitle>Notifications</SectionTitle>
      <Card>
        {Object.entries(data.notifications).map(([key, enabled]) => (
          <View key={key} style={screenStyles.settingRow}><Text style={screenStyles.bodyText}>{capitalize(key)} alerts</Text><Switch value={enabled} onValueChange={(value) => change(key, value)} trackColor={{ true: colors.brand }} /></View>
        ))}
      </Card>
      <SectionTitle>Connected IoT devices</SectionTitle>
      {data.devices.map((device) => <Card key={device.deviceID}><View style={screenStyles.rowBetween}><Text style={screenStyles.cardTitle}>{device.name}</Text><Badge text={device.status} /></View><Text style={screenStyles.caption}>{device.type} - Firmware {device.firmware}</Text></Card>)}
      <Button secondary label="Log out" onPress={onLogout} />
    </>
  );
}

function AdminApp({ token, user, onLogout }: { token: string; user: User; onLogout: () => void }) {
  const [tab, setTab] = useState<(typeof adminTabs)[number]>("Overview");
  return (
    <Shell title={user.fullName.split(" ")[0] || "Admin"} subtitle="Administrator console" tabs={adminTabs} selected={tab} onSelect={(next) => setTab(next as typeof tab)}>
      {tab === "Overview" && <AdminOverview token={token} onLogout={onLogout} />}
      {tab === "Users" && <AdminUsers token={token} />}
      {tab === "Devices" && <AdminDevices token={token} />}
      {tab === "Reports" && <AdminReports token={token} />}
      {tab === "Maintenance" && <AdminMaintenance token={token} />}
    </Shell>
  );
}

function AdminOverview({ token, onLogout }: { token: string; onLogout: () => void }) {
  const { data, error } = useResource<{ registeredHouseholds: number; activeDevices: number; waterSavedLiters: number; pendingMaintenance: number }>("/dashboard", token);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return <><SectionTitle>System overview</SectionTitle><View style={screenStyles.quickGrid}><Metric label="Households" value={`${data.registeredHouseholds}`} /><Metric label="Active devices" value={`${data.activeDevices}`} /><Metric label="Water saved" value={`${data.waterSavedLiters} L`} /><Metric label="Maintenance" value={`${data.pendingMaintenance}`} /></View><Button secondary label="Log out" onPress={onLogout} /></>;
}

function AdminUsers({ token }: { token: string }) {
  const { data, error, reload } = useResource<User[]>("/admin/users", token);
  async function toggle(user: User) {
    await api(`/admin/users/${user.userID}/status`, token, { method: "PATCH", body: JSON.stringify({ isActive: !user.isActive }) });
    reload();
  }
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return <><SectionTitle>User management</SectionTitle>{data.map((user) => <Card key={user.userID}><View style={screenStyles.rowBetween}><Text style={screenStyles.cardTitle}>{user.fullName}</Text><Badge text={user.isActive ? "Active" : "Suspended"} tone={user.isActive ? "good" : "danger"} /></View><Text style={screenStyles.bodyText}>{user.email}</Text><Text style={screenStyles.caption}>{user.householdAddress}</Text><Button secondary label={user.isActive ? "Suspend account" : "Restore account"} onPress={() => toggle(user)} /></Card>)}</>;
}

function AdminDevices({ token }: { token: string }) {
  const { data, error } = useResource<Device[]>("/admin/devices", token);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return <><SectionTitle>Device management</SectionTitle>{data.map((device) => <Card key={device.deviceID}><View style={screenStyles.rowBetween}><Text style={screenStyles.cardTitle}>{device.name}</Text><Badge text={device.status} tone={device.status === "Online" ? "good" : "caution"} /></View><Text style={screenStyles.bodyText}>{device.type} - {device.deviceID}</Text><Text style={screenStyles.caption}>Firmware {device.firmware}{device.battery ? ` - Battery ${device.battery}%` : ""}</Text></Card>)}</>;
}

function AdminReports({ token }: { token: string }) {
  const { data, error } = useResource<{ savingsByMonth: Array<{ month: string; liters: number }>; sensorUptimePercent: number; completedTreatments: number }>("/admin/reports", token);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  const max = Math.max(...data.savingsByMonth.map((month) => month.liters));
  return <><SectionTitle>System reports</SectionTitle><Card><Text style={screenStyles.cardTitle}>Monthly water savings</Text>{data.savingsByMonth.map((item) => <View key={item.month} style={screenStyles.reportRow}><Text style={screenStyles.reportMonth}>{item.month}</Text><View style={[screenStyles.reportBar, { width: `${(item.liters / max) * 64}%` }]} /><Text style={screenStyles.caption}>{item.liters} L</Text></View>)}</Card><View style={screenStyles.metrics}><Metric label="Sensor uptime" value={`${data.sensorUptimePercent}%`} /><Metric label="Treatments" value={`${data.completedTreatments}`} /></View></>;
}

function AdminMaintenance({ token }: { token: string }) {
  const { data, error } = useResource<Array<{ taskID: number; title: string; schedule: string; scope: string; status: string }>>("/admin/maintenance", token);
  if (error) return <ErrorNotice message={error} />;
  if (!data) return <Loading />;
  return <><SectionTitle>Maintenance operations</SectionTitle>{data.map((task) => <Card key={task.taskID}><View style={screenStyles.rowBetween}><Text style={screenStyles.cardTitle}>{task.title}</Text><Badge text={task.status} /></View><Text style={screenStyles.bodyText}>{task.scope}</Text><Text style={screenStyles.caption}>{task.schedule}</Text></Card>)}</>;
}

function useResource<T>(path: string, token: string, interval?: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const load = async () => {
    try {
      setData(await api<T>(path, token));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load data.");
    }
  };
  useEffect(() => {
    load();
    if (!interval) return;
    const id = setInterval(load, interval);
    return () => clearInterval(id);
  }, [path, token, interval]);
  return { data, error, reload: load };
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const authStyles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: "center", padding: 24 },
  logo: { height: 64, width: 64, borderRadius: 20, backgroundColor: colors.darkBrand, alignSelf: "center", justifyContent: "center", alignItems: "center" },
  logoText: { color: colors.white, fontSize: 26, fontWeight: "800" },
  title: { color: colors.darkBrand, fontSize: 34, textAlign: "center", fontWeight: "800", marginTop: 14 },
  subtitle: { color: colors.muted, textAlign: "center", marginBottom: 22 },
  form: { padding: 20 },
  formTitle: { color: colors.ink, fontSize: 20, fontWeight: "700", marginBottom: 12 },
  field: { marginBottom: 13 },
  label: { color: colors.ink, fontSize: 13, fontWeight: "600", marginBottom: 5 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 13, color: colors.ink, backgroundColor: "#FCFEFE" },
  error: { color: colors.danger, marginVertical: 5 },
  link: { paddingTop: 16, alignItems: "center" },
  linkText: { color: colors.brand, fontWeight: "600" },
  demo: { marginTop: 10, alignItems: "center" },
  demoTitle: { color: colors.muted, marginBottom: 9 },
  demoActions: { flexDirection: "row", gap: 22 },
  demoLink: { color: colors.brand, fontWeight: "700" },
  endpoint: { color: colors.muted, marginTop: 12, fontSize: 11 }
});

const screenStyles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  eyebrow: { fontSize: 12, fontWeight: "600", letterSpacing: 0.6, color: colors.muted, textTransform: "uppercase" },
  title: { color: colors.ink, fontSize: 25, fontWeight: "800" },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand, fontWeight: "800", fontSize: 18 },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 20, paddingBottom: 22 },
  hero: { backgroundColor: colors.darkBrand, borderColor: colors.darkBrand, padding: 20 },
  heroLabel: { color: "#B7DAD7", fontSize: 12, fontWeight: "700", letterSpacing: 0.9 },
  gauge: { paddingVertical: 18 },
  gaugeNumber: { fontSize: 50, lineHeight: 54, fontWeight: "800", color: colors.white },
  gaugeCaption: { color: "#C9DFDD", fontSize: 14 },
  metrics: { flexDirection: "row", gap: 12 },
  metric: { flex: 1, marginBottom: 0 },
  metricValue: { color: colors.ink, fontSize: 23, fontWeight: "800" },
  metricLabel: { color: colors.muted, fontSize: 12, marginTop: 4 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickCard: { width: "48%", minHeight: 72, justifyContent: "center", marginBottom: 0 },
  quickText: { color: colors.ink, fontWeight: "700" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 },
  cardTitle: { color: colors.ink, fontWeight: "700", fontSize: 16, flexShrink: 1 },
  bodyText: { color: colors.ink, lineHeight: 21, marginVertical: 5 },
  caption: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  action: { color: colors.brand, fontWeight: "700" },
  chart: { height: 94, flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 16 },
  bar: { flex: 1, backgroundColor: colors.brand, borderRadius: 5 },
  sensorRow: { flexDirection: "row", gap: 7, marginTop: 14 },
  sensor: { flex: 1, backgroundColor: colors.pale, borderRadius: 10, padding: 7, alignItems: "center" },
  sensorValue: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  sensorLabel: { color: colors.muted, fontSize: 10, marginTop: 3 },
  score: { color: colors.brand, fontWeight: "700", fontSize: 12 },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 46 },
  reportRow: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 9 },
  reportMonth: { color: colors.muted, width: 28 },
  reportBar: { height: 12, minWidth: 20, backgroundColor: colors.brand, borderRadius: 8 },
  nav: { backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", paddingBottom: Platform.OS === "ios" ? 16 : 8, paddingTop: 10 },
  navItem: { flex: 1, alignItems: "center", minHeight: 34 },
  navLabel: { color: colors.muted, fontSize: 10, fontWeight: "600", textAlign: "center" },
  navLabelActive: { color: colors.brand, fontWeight: "800" },
  navMarker: { backgroundColor: colors.brand, height: 3, width: 20, borderRadius: 3, marginTop: 7 }
});
