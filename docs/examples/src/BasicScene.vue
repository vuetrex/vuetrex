<script setup lang="ts">
import { Vuetrex } from '@exceeder/vuetrex'

</script>

<template>
  <Vuetrex height="300px">
    <vx-box
      id="gateway"
      text="gateway"
      :size="1.2"
      :height="0.45"
      :material="{ color: 0x2a5cb2, roughness: 0.42 }"
    />
  </Vuetrex>
</template>
