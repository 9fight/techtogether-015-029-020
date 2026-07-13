<script setup>
import { ArrowLeft, ArrowRight, Search, Sparkles, Volleyball } from '@lucide/vue'
defineEmits(['home', 'activities'])
</script>

<template>
  <main class="not-found-page">
    <div class="nf-grid"></div><i class="nf-glow one"></i><i class="nf-glow two"></i>
    <button class="nf-brand" @click="$emit('home')"><span class="nf-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
    <section class="nf-content">
      <span class="nf-kicker"><Sparkles :size="14" /> PAGE NOT FOUND</span>
      <div class="nf-number"><span>4</span><i><Volleyball /></i><span>4</span></div>
      <h1>เหมือนบอลจะ<br><em>ออกนอกสนาม!</em></h1>
      <p>หน้าที่คุณกำลังหาอาจถูกย้าย ลบ<br>หรือไม่มีอยู่ในระบบแล้ว</p>
      <div><button @click="$emit('home')"><ArrowLeft :size="18" /> กลับหน้าหลัก</button><button @click="$emit('activities')">ค้นหากิจกรรม <Search :size="18" /></button></div>
    </section>
    <footer><span>ERROR / 404</span><p>ยังมีกิจกรรมดี ๆ รอคุณอยู่</p><button @click="$emit('activities')">ไปดูกัน <ArrowRight :size="15" /></button></footer>
  </main>
</template>
