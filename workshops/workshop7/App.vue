<template>
  <main>
    <header><a href="/">V<span>∷</span> VUETREX</a><span>WORKSHOP 007 / AGENT SIMULATION</span><div class="live"><i :class="{held:paused}"></i>{{ paused ? 'PAUSED' : 'CAFÉ OPEN' }}</div></header>
    <div class="workspace">
      <section ref="viewport" class="scene">
        <div class="title"><p class="eyebrow">A SMALL PLACE. A COMPLEX SYSTEM.</p><h1>Common<br><em>grounds.</em></h1><p>Your café. Its own little world.</p></div>
        <Vuetrex v-if="elements" width="100%" height="100%" :settings="settings" :elements="elements" @ready="ready" @scene-error="sceneError">
          <vx-lighting :key-intensity="2.4" :fill-intensity="1.7" shadow-quality="high" />
          <vx-environment preset="studio" :intensity=".65" />
          <vx-floor finish="matte" :color="0xeee9de" :grid="false" :captions="false" />
          <vx-group :placement="origin" fit="none">
            <vx-cafe id="cafe-building" :placement="origin" fit="none" />
            <!-- Encodings already contain café coordinates; all batches must share the origin. -->
            <vx-instances :participates-in-layout="false" id="customers" :items="people" key-by="id" :geometry="bodyGeometry" :encoding="bodyEncoding" :material="ceramic" anchor="origin" @click="selectGuest" />
            <vx-instances :participates-in-layout="false" id="faces" :items="people" key-by="id" :geometry="headGeometry" :encoding="headEncoding" :material="skin" anchor="origin" @click="selectGuest" />
            <vx-instances :participates-in-layout="false" id="left-legs" :items="people" key-by="id" :geometry="legGeometry" :encoding="legEncoding(-1)" :material="trousers" anchor="origin" />
            <vx-instances :participates-in-layout="false" id="right-legs" :items="people" key-by="id" :geometry="legGeometry" :encoding="legEncoding(1)" :material="trousers" anchor="origin" />
            <vx-instances :participates-in-layout="false" id="coffee-cups" :items="people.filter(p=>p.served)" key-by="id" :geometry="cupGeometry" :encoding="cupEncoding" :material="cupMaterial" anchor="origin" />
            <vx-instances :participates-in-layout="false" id="order-halos" :items="people.filter(p=>!p.staff)" key-by="id" :geometry="haloGeometry" :encoding="haloEncoding" :material="haloMaterial" anchor="origin" @click="selectGuest" />
          </vx-group>
        </Vuetrex>
        <div v-else class="loading">{{ error || 'Opening the café…' }}</div>
        <div class="scene-bottom"><div class="views"><button :aria-pressed="!plan" @click="view(false)">Perspective ↗</button><button :aria-pressed="plan" @click="view(true)">Floor plan ⊙</button></div><p>Drag to orbit · Scroll to zoom · Click a customer to follow their story</p></div>
        <div class="legend"><span v-for="(label,i) in ['Arriving','In queue','Brewing','Coffee in hand']" :key="label"><i :style="{background:['#72b7c6','#e7b868','#df8963','#a4c5a0'][i]}"></i>{{ label }}</span></div>
        <div v-if="selectedGuest" class="guest"><button @click="selected=''" aria-label="Close customer">×</button><span class="eyebrow">{{ selectedGuest.id.replace('guest-','GUEST ') }}</span><h3>{{ phaseLabels[selectedGuest.phase] }}</h3><p>{{ selectedGuest.drink }} · {{ Math.round(stats.time-selectedGuest.born) }}s since arrival</p><span :style="{color:COLORS[selectedGuest.phase]}">{{ selectedGuest.served ? 'Coffee collected. Take a moment.' : 'A tiny person with a very real deadline.' }}</span></div>
        <p v-if="error && elements" class="error" role="alert">{{ error }}</p>
      </section>
      <aside>
        <div class="clock"><span class="eyebrow">SATURDAY / THE MORNING SHIFT</span><strong>{{ clock }}</strong><span>1 real second = {{ speed }} café seconds</span></div>
        <div class="metrics"><div><strong>{{ stats.served }}</strong><span>coffees served</span></div><div><strong>${{ stats.revenue.toFixed(2) }}</strong><span>sales · CAD</span></div><div><strong>{{ Math.round(stats.meanWait) }}<small>s</small></strong><span>mean time to coffee</span></div><div><strong>{{ stats.lost }}</strong><span>walked away</span></div></div>
        <div class="flow"><span class="eyebrow">THE PULSE OF THE ROOM</span><div class="pipeline"><span>QUEUE <b>{{ stats.queue }}</b></span><span>BREW <b>{{ stats.waiting }}</b></span><span>SEATS <b>{{ stats.occupied }}/8</b></span></div><div class="spark" aria-label="Recent queue length"><i v-for="(h,i) in history" :key="i" :style="{height:`${4+Math.min(h,14)*3}px`}"></i></div><p>{{ status }}</p></div>
        <section class="control"><span class="eyebrow">CHANGE ONE THING. WATCH THE RIPPLE.</span>
          <label>Arrivals <b>{{ demand.toFixed(1) }} / min</b><input v-model.number="demand" type="range" min=".5" max="5" step=".1"></label>
          <label class="row">Behind the counter <select v-model.number="baristas"><option :value="1">1 barista</option><option :value="2">2 baristas</option></select></label>
          <button class="rush" @click="rush">＋ A group of five walks in</button>
          <label class="toggle"><input v-model="machineDown" type="checkbox"> Espresso machine trouble <span>¼ speed</span></label>
          <label class="toggle"><input v-model="takeaway" type="checkbox"> Takeaway only <span>no seating</span></label>
        </section>
        <section class="journal"><span class="eyebrow">FROM THE FLOOR</span><p v-for="(event,i) in stats.events.slice(0,3)" :key="`${event.time}-${i}`"><time>{{ minute(event.time) }}</time>{{ event.text }}</p></section>
        <button class="notes-toggle" @click="notes=!notes">{{ notes ? 'Close' : 'Model & Vuetrex field notes' }} {{ notes?'−':'+' }}</button>
      </aside>
    </div>
    <footer><span>BLENDER → glTF → VUETREX → A LIVING CAFÉ</span><div><button @click="paused=!paused">{{ paused?'▶ Resume':'Ⅱ Pause' }}</button><select v-model.number="speed" aria-label="Simulation speed"><option :value="1">1×</option><option :value="5">5×</option><option :value="12">12×</option></select><button @click="reset">↺ New shift</button></div><span>LOCAL RULES. ORDINARY MAGIC.</span></footer>
    <section v-if="notes" class="notes"><button @click="notes=false" aria-label="Close notes">×</button><p class="eyebrow">WORKSHOP 07 / FIELD NOTES</p><h2>A café is a queueing network.</h2><p>Seeded Poisson arrivals. Seven seconds at the register. Espresso takes 19 seconds; a latte takes 34. Each barista can prepare one drink at a time. Customers have 160–340 seconds of patience. Eight seats are reserved when a drink is collected; a full room means takeaway. Customers leave after 80–240 seconds of coffee time.</p><p>Routes use A* around hand-authored furniture footprints in the original Blender coordinates. People are schematic agents; this is an illustrative operations model. Service rates and prices are assumptions, not measurements. Agents can overlap: collision avoidance is a next step.</p><h3>What Vuetrex is doing</h3><p>Vue owns controls and sampled simulation state. Six keyed instance hosts render bodies, heads, legs, cups and status rings, including instance picking. A local GroupNode imports the café with explicit resource ownership. Camera, lighting, environment, shadows and lifecycle remain stage-owned. No core changes.</p><h3>Next Blender export</h3><p>Add named empties for Entrance, Register, Pickup, Barista and Seat01–08, and separate wall, floor and counter meshes. The current Room mesh joins floor and walls, which prevents clean wall cutaways. The README includes a full asset review.</p></section>
  </main>
</template>
<script setup lang="ts">
import { computed, markRaw, onBeforeUnmount, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { Box3, CapsuleGeometry, SphereGeometry, TorusGeometry, CylinderGeometry, LoadingManager, Matrix4, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Vuetrex, type VxSettings, type VxStage, type VxMouseEvent, type InstanceEncoding } from '@/lib-components/index.js';
import { CafeCamera } from './camera.js';
import { cafeElements } from './elements.config.js';
import { cafeElement, disposeCafe } from './CafeAsset.js';
import { CafeSimulation, COLORS, type Guest, type Phase } from './simulation.js';
// Explicit URL mapping also packages the glTF's external resources in standalone builds.
import modelUrl from '../assets/cafe/cafe-qb3.gltf?url';
import binUrl from '../assets/cafe/cafe-qb3.bin?url';
import roomUrl from '../assets/cafe/bakedRooom2.png?url';
import colorsUrl from '../assets/cafe/colors.png?url';
import boardUrl from '../assets/cafe/bakedBoard.png?url';
import artUrl from '../assets/cafe/9579413.jpg?url';
interface Person extends Guest {
    staff?: boolean;
}
let sim = new CafeSimulation();
sim.step(120); // Open on an established shift, with customers already circulating.
const paused = ref(false), speed = ref(5), demand = ref(1.8), baristas = ref(1), machineDown = ref(false), takeaway = ref(false), notes = ref(false), error = ref(''), selected = ref(''), plan = ref(false);
const elements = shallowRef<ReturnType<typeof makeElements>>(), people = shallowRef<Person[]>([]);
function makeElements(asset: Parameters<typeof cafeElement>[0]) { return markRaw(cafeElements.defineElements({ 'vx-cafe': cafeElement(asset) })); }
const stats = shallowRef(snapshot()), history = ref<number[]>(Array(45).fill(0));
function snapshot() { return { time: sim.time, served: sim.served, revenue: sim.revenue, meanWait: sim.meanWait, lost: sim.lost, queue: sim.queue.length, waiting: sim.waiting, occupied: sim.occupied, busy: sim.busy, events: [...sim.events] }; }
const origin = { position: new Vector3(), orientation: new Quaternion(), scale: new Vector3(1, 1, 1) };
const settings: VxSettings = { backgroundColor: 0xeee9de, floorColor: 0xeee9de, floorGrid: false, floorMirror: false, floorCaptions: false, shadows: true, lightColor1: 0xffedcf, lightColor2: 0xe2ebff };
const viewport = ref<HTMLElement>();
let cafeCamera: CafeCamera | undefined;
const ceramic = { color: 0xffffff, roughness: .8 }, skin = { color: 0xffffff, roughness: 1 }, trousers = { color: 0x344347, roughness: 1 }, haloMaterial = { color: 0xffffff, roughness: 1, emissive: 0x222222 };
const bodyGeometry = () => new CapsuleGeometry(.14, .5, 4, 8), headGeometry = () => new SphereGeometry(.13, 10, 8), legGeometry = () => new CapsuleGeometry(.055, .48, 3, 6);
const cupMaterial = { color: 0xf8eedb, roughness: .3 };
const cupGeometry = () => new CylinderGeometry(.055, .04, .1, 10);
const cupEncoding: InstanceEncoding<Person> = { transform: p => transform(p, 1.12, .24, .08), color: () => 0xffffff };
const haloGeometry = () => { const g = new TorusGeometry(.25, .018, 4, 28); g.rotateX(Math.PI / 2); return g; };
function transform(p: Person, y: number, x = 0, z = 0, scale = 1) { const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), p.angle), pos = new Vector3(x, 0, z).applyQuaternion(q).add(new Vector3(p.x, y, p.z)); return new Matrix4().compose(pos, q, new Vector3(scale, scale, scale)); }
const bodyEncoding: InstanceEncoding<Person> = { transform: p => transform(p, p.phase === 'drinking' ? .95 : 1.02), color: p => p.staff ? '#384d52' : COLORS[p.phase] };
const headEncoding: InstanceEncoding<Person> = { transform: p => transform(p, p.phase === 'drinking' ? 1.43 : 1.55), color: p => p.staff ? '#d9bda0' : ['#bf8e70', '#e0bd96', '#9c6d54'][Number(p.id.split('-')[1]) % 3]! };
const legEncodings = [-1, 1].map(side => ({ transform: (p: Person) => transform(p, p.phase === 'drinking' ? .52 : .39, side * .075, Math.sin(stats.value.time * 5 + Number(p.id.split('-')[1])) * (p.route.length ? .06 : 0)), color: () => 0xffffff }));
const legEncoding = (side: number) => legEncodings[side < 0 ? 0 : 1]!;
const haloEncoding: InstanceEncoding<Person> = { transform: p => transform(p, .025), color: p => COLORS[p.phase] };
const selectedGuest = computed(() => people.value.find(p => p.id === selected.value));
const phaseLabels: Record<Phase, string> = { arriving: 'Just walked in', queue: 'Waiting to order', ordering: 'The usual, please', waiting: 'Is my coffee ready?', pickup: 'Picking up coffee', seating: 'Found a place to sit', drinking: 'A little time for myself', leaving: 'Back to the world' };
const clock = computed(() => { const seconds = 8 * 3600 + Math.floor(stats.value.time); return `${String(Math.floor(seconds / 3600) % 24).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; });
const status = computed(() => machineDown.value ? 'Extraction is slower. Watch preparation become the bottleneck.' : stats.value.queue > 5 ? 'The queue is growing. Demand is outrunning service.' : stats.value.waiting > 3 ? 'Orders are piling up behind the counter. Try a second barista.' : 'A good rhythm. A little waiting, a little conversation.');
let loadedAsset: Parameters<typeof cafeElement>[0] | undefined;
let stop: (() => void) | undefined, disposed = false, previous = 0, sample = 0, chart = 0;
function publish() { people.value = [...sim.guests.map(g => ({ ...g })), ...Array.from({ length: sim.baristas }, (_, i) => ({ id: `staff-${i}`, x: -2.6 - i * .72, z: 2.77, angle: Math.PI, phase: 'ordering' as Phase, route: [], born: 0, until: 0, seat: -1, patience: 0, drink: 'latte' as const, served: false, staff: true }))]; stats.value = snapshot(); }
function ready(stage: VxStage) {
    if (loadedAsset && viewport.value) {
        cafeCamera = new CafeCamera(stage, new Box3().setFromObject(loadedAsset), viewport.value);
    }
    publish(); stop = stage.onEachFrame(time => { if (!previous) {
    previous = time;
    return;
} const dt = Math.max(0, Math.min((time - previous) / 1000, .1)); previous = time; sim.demand = demand.value; sim.baristas = baristas.value; sim.machineDown = machineDown.value; sim.seatsEnabled = !takeaway.value; if (!paused.value)
    sim.step(dt * speed.value); sample += dt; chart += dt; if (sample >= .04) {
    sample = 0;
    publish();
} if (chart >= 1) {
    chart = 0;
    history.value = [...history.value.slice(1), sim.queue.length];
} }); }
function view(isPlan: boolean) { plan.value = isPlan; cafeCamera?.view(isPlan); }
function selectGuest(e: VxMouseEvent) { if (e.vxInstance?.id?.startsWith('guest-'))
    selected.value = e.vxInstance.id; }
function rush() { sim.rush(); publish(); }
function reset() { sim = new CafeSimulation(); selected.value = ''; history.value = Array(45).fill(0); publish(); }
function minute(t: number) { return `+${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }
function sceneError(e: {
    message?: string;
}) { error.value = e.message ?? 'Scene error'; }
onMounted(async () => { try {
    const urls: Record<string, string> = { 'cafe-qb3.bin': binUrl, 'bakedRooom2.png': roomUrl, 'colors.png': colorsUrl, 'bakedBoard.png': boardUrl, '9579413.jpg': artUrl };
    const manager = new LoadingManager();
    manager.setURLModifier(url => urls[url.split('/').pop()!] ?? url);
    const gltf = await new GLTFLoader(manager).loadAsync(modelUrl);
    if (disposed) {
        disposeCafe(gltf.scene);
        return;
    }
    loadedAsset = gltf.scene;
    elements.value = makeElements(gltf.scene);
}
catch (e) {
    error.value = `Could not open café: ${String(e)}`;
} });
onBeforeUnmount(() => { disposed = true; stop?.(); cafeCamera?.dispose(); });
// Fallback also covers a WebGL/stage initialization failure before the asset host mounts.
onUnmounted(() => { if (loadedAsset)
    disposeCafe(loadedAsset); });
</script>
<style scoped>
main{height:100svh;min-height:720px;display:flex;flex-direction:column;color:#364340;background:#eee9de;font:12px Arial,Helvetica,sans-serif}header{height:69px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;padding:0 32px;border-bottom:1px solid #34483b22;font:10px monospace;letter-spacing:.1em}header a{font-weight:bold;color:#384b42;letter-spacing:.15em;text-decoration:none}header a span{font-size:24px;margin:0 10px;color:#b57d50}.live{display:flex;align-items:center;gap:9px}.live i{width:6px;height:6px;background:#6b956d;border-radius:50%}.live i.held{background:#be8056}.workspace{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 326px}.scene{position:relative;min-height:0;overflow:hidden}.scene :deep(canvas){cursor:grab}.title{position:absolute;left:35px;top:27px;z-index:1;pointer-events:none}.eyebrow{font:9px monospace;letter-spacing:.14em;color:#7b8071}.title h1{font:clamp(36px,4.3vw,68px)/.95 Georgia,serif;font-weight:normal;letter-spacing:-.055em;margin:20px 0 15px}.title h1 em{color:#9a6e4c;font-weight:normal}.title>p:last-child{color:#7d8477;font-size:11px}.scene-bottom{position:absolute;bottom:42px;left:32px;right:25px;display:flex;align-items:center;justify-content:space-between;gap:15px}.scene-bottom p{font:9px monospace;color:#8b8b7c}.views{display:flex;gap:4px}button,select{background:transparent;border:1px solid #65736444;color:#455b4b;padding:9px 12px;font:10px monospace;cursor:pointer;border-radius:3px}button:hover{background:#dcded0}button[aria-pressed=true]{background:#455b4b;color:#fff}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #a77249;outline-offset:3px}.legend{position:absolute;bottom:17px;left:32px;display:flex;gap:18px;font:9px monospace;color:#7b8375}.legend span{display:flex;align-items:center;gap:6px}.legend i{width:7px;height:7px;border-radius:50%}aside{background:#f8f5ed;border-left:1px solid #354c3f22;padding:28px 25px 10px;overflow:auto}.clock{display:flex;flex-direction:column;gap:10px}.clock strong{font:38px Georgia,serif;letter-spacing:-.03em}.clock>span:last-child{font:9px monospace;color:#989a8a}.metrics{display:grid;grid-template-columns:1fr 1fr;gap:22px 12px;padding:24px 0;border-bottom:1px solid #354c3f22}.metrics>div{display:flex;flex-direction:column;gap:6px}.metrics strong{font:29px Georgia,serif;letter-spacing:-.04em}.metrics small{font:12px monospace;margin-left:3px}.metrics span{font-size:10px;color:#89907f}.flow{padding:22px 0 12px}.pipeline{display:flex;justify-content:space-between;margin-top:16px;font:9px monospace;color:#888c7b}.pipeline b{font-size:13px;color:#455b4b;margin-left:5px}.spark{height:49px;display:flex;gap:3px;align-items:end;margin-top:13px;border-bottom:1px solid #ccc9b8}.spark i{flex:1;background:#bfa37b;max-height:48px}.flow>p{min-height:30px;font-size:11px;line-height:1.5;color:#7d8574}.control{border-top:1px solid #354c3f22;padding-top:18px}.control>label:not(.toggle){display:block;margin-top:18px;font-size:11px}.control b{float:right;font:10px monospace;color:#9a6e4c}input[type=range]{width:100%;accent-color:#6d8065;height:3px;display:block;margin:15px 0 22px}.control .row{display:flex!important;align-items:center;justify-content:space-between}.row select{font-size:10px;padding:6px}.rush{width:100%;background:#455b4b;color:#fff;border:0;padding:12px;margin:17px 0 9px}.rush:hover{background:#61765b}.toggle{display:flex;align-items:center;gap:6px;margin:12px 0;font-size:10px}.toggle input{accent-color:#a77249;margin:0}.toggle span{margin-left:auto;color:#9b9b8b;font:9px monospace}.journal{border-top:1px solid #354c3f22;margin-top:20px;padding-top:18px}.journal p{font-size:10px;color:#818675;line-height:1.5;display:flex;gap:12px}.journal time{font:9px monospace;color:#a28561;white-space:nowrap}.notes-toggle{font-size:9px;border:0;padding:12px 0;color:#8a8f7e}footer{height:61px;flex-shrink:0;border-top:1px solid #354c3f22;display:flex;align-items:center;justify-content:space-between;padding:0 32px;font:8px monospace;letter-spacing:.08em;color:#8b8b7b}footer>div{display:flex;gap:7px}.guest{position:absolute;right:24px;top:25px;background:#f8f5edf5;border:1px solid #b4bdab;padding:20px;width:245px;box-shadow:0 10px 40px #34483b17}.guest button,.notes>button{float:right;border:0;padding:0 3px;font-size:20px}.guest h3{font:22px Georgia,serif;font-weight:normal}.guest p{font:10px monospace;color:#818675}.guest>span:last-child{font-size:10px}.notes{position:fixed;z-index:10;right:35px;top:85px;bottom:85px;overflow:auto;width:min(470px,calc(100vw - 40px));padding:30px;background:#f8f5ed;border:1px solid #a9b59f;box-shadow:0 20px 100px #263d3b33}.notes h2{font:30px Georgia,serif}.notes h3{font:20px Georgia,serif;margin-top:25px}.notes p:not(.eyebrow){font-size:12px;line-height:1.8;color:#78816f}.loading{position:absolute;top:50%;left:40%;font:12px monospace}.error{position:absolute;bottom:80px;left:25px;background:#782f25;color:white;padding:15px}
@media(max-height:850px) and (min-width:801px){aside{padding-top:18px}.clock strong{font-size:30px}.metrics{padding:17px 0;gap:15px}.flow{padding-top:15px}.journal{margin-top:14px;padding-top:14px}.control{padding-top:13px}.control>label:not(.toggle){margin-top:13px}.journal p:nth-of-type(n+2){display:none}}
@media(max-width:1050px){.workspace{grid-template-columns:minmax(0,1fr) 290px}aside{padding-inline:20px}.scene-bottom{display:block}.scene-bottom p{font-size:8px}.title{left:24px}.title h1{font-size:44px}footer>span:last-child{display:none}header>span{font-size:8px}.legend{gap:10px;font-size:8px}}
@media(max-width:800px){main{height:auto;min-height:100svh}header{height:57px;padding:0 18px}header>span{display:none}.workspace{display:flex;flex-direction:column}.scene{height:620px;flex-shrink:0}.title{top:16px;left:20px}.title h1{font-size:42px}.title .eyebrow{font-size:8px}aside{border-top:1px solid #354c3f22;padding:23px;overflow:visible}.metrics{grid-template-columns:repeat(4,1fr)}.metrics strong{font-size:24px}.control{max-width:none}.scene-bottom{left:20px;bottom:45px}.legend{left:20px}.clock strong{font-size:32px}.journal p:nth-of-type(n+3){display:none}footer{padding:0 18px}footer>span{font-size:7px;max-width:110px;line-height:1.6}.guest{top:185px;right:15px;width:215px}.notes{right:20px;top:75px}.loading{left:25%}}
</style>
