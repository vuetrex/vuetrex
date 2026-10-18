<template>
  <vuetrex :camera="camera" height="75vh" :settings="{ connectorLaneSpacing: 0 }">
    <vx-layer>
      <vx-row>
        <vx-box v-for="(el,i) in items" :key="i" :name="'a'+i" :id="'a'+i" :text="'dynamic '+el" @click="dBoxClick"/>
      </vx-row>
      <vx-row>
        <vx-box name="b1" id="b1" text="I'm lost" @click="dBoxClick"/>
        <vx-box name="b2" id="b2" text="busy bee" @click="dBoxClick"/>
        <vx-box name="b3" id="b3" @click="dBoxClick" />
        <vx-box name="b4" id="b4" @click="dBoxClick" text="bot"/>
      </vx-row>
      <vx-row>
        <vx-box name="c1" id="c1" />
        <vx-cylinder name="c2" id="c2" :text="'clicks: ' + counter" @click="cylinderClick"/>
        <vx-cylinder name="c3" id="c3" text="new" />
      </vx-row>
      <vx-row>
        <vx-box name="d1" id="d1" size="1.2" @click="dBoxClick" />
      </vx-row>
      <vx-row v-if="extraRow">
        <vx-box name="e1" id="e1" size="1"/>
      </vx-row>
    </vx-layer>
    <!-- Automatic ports and corridors are planned together for this collection. -->
    <vx-connectors scope="tab-a" route-strategy="orthogonal"
      stroke-color="#a8f5ff" stroke-width="0.012" stroke-opacity="0.6" marker-end="none">
      <vx-edge v-for="(el, i) in items" :key="'a' + i + ':b2'" :from="'a' + i" to="b2" />
      <vx-edge v-if="items.length" key="b2:a0" from="b2" to="a0" />
      <vx-edge key="b3:b2" from="b3" to="b2" />
      <vx-edge key="c2:b3" from="c2" to="b3" />
      <vx-edge key="d1:c2" from="d1" to="c2" />
      <vx-edge v-if="extraRow" key="e1:d1" from="e1" to="d1" />
    </vx-connectors>
  </vuetrex>
</template>

<script lang="ts">
import {ref} from 'vue';
import {Vuetrex} from '@/lib-components/index.js';

export default {
  components: {
    Vuetrex
  },
  props: {
    items: {
      type: Array,
      default: () => ([])
    },
    extraRow: {
      type: Boolean,
      default: false
    }
  },
  setup() {
    const counter = ref(0);
    const camera = ref("scene"); //initially point camera to the overview

    function cylinderClick(ev:any) {
      counter.value++;
    }

    function dBoxClick(ev:any) {
      console.log("Clicked: ",ev.vxNode.id)
      camera.value === ev.vxNode.id ? camera.value = "scene" : camera.value = ev.vxNode.id;
    }

    return {
      camera,
      counter,
      cylinderClick,
      dBoxClick
    }
  }
}
</script>
