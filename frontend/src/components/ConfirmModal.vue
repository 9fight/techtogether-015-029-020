<script setup>
import { AlertTriangle, X } from '@lucide/vue'

defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  confirmText: { type: String, default: 'ยืนยัน' },
  cancelText: { type: String, default: 'ยกเลิก' },
  tone: { type: String, default: 'danger' },
})
defineEmits(['confirm', 'close'])
</script>

<template>
  <Transition name="system-modal">
    <div class="system-modal-backdrop" role="presentation" @click.self="$emit('close')">
      <section class="confirm-modal" role="alertdialog" aria-modal="true" :aria-labelledby="`confirm-${title}`">
        <button class="modal-close" aria-label="ปิด" @click="$emit('close')"><X /></button>
        <span class="confirm-icon" :class="tone"><AlertTriangle /></span>
        <small>PLEASE CONFIRM</small>
        <h2 :id="`confirm-${title}`">{{ title }}</h2>
        <p>{{ description }}</p>
        <div><button @click="$emit('close')">{{ cancelText }}</button><button :class="tone" @click="$emit('confirm')">{{ confirmText }}</button></div>
      </section>
    </div>
  </Transition>
</template>
