<script setup>
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from '@lucide/vue'
import { reactive, ref } from 'vue'
import { authApi, authToken } from '../api.js'

const props = defineProps({ initialMode: { type: String, default: 'login' } })
const emit = defineEmits(['back', 'authenticated'])
const mode = ref(props.initialMode)
const loading = ref(false)
const error = ref('')
const showPassword = ref(false)
const form = reactive({ name: '', studentId: '', email: '', identifier: '', password: '', confirmPassword: '' })

function switchMode(nextMode) {
  mode.value = nextMode
  error.value = ''
  history.replaceState({}, '', nextMode === 'register' ? '/register' : '/login')
}

async function submit() {
  error.value = ''
  if (mode.value === 'register' && form.password !== form.confirmPassword) {
    error.value = 'ยืนยันรหัสผ่านไม่ตรงกัน'
    return
  }
  loading.value = true
  try {
    const result = mode.value === 'login'
      ? await authApi.login({ identifier: form.identifier, password: form.password })
      : await authApi.register({ name: form.name, studentId: form.studentId, email: form.email, password: form.password })
    authToken.set(result.token)
    emit('authenticated', result.user)
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page">
    <section class="auth-poster">
      <button class="auth-brand" @click="$emit('back')"><span class="auth-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
      <div class="auth-orbit orbit-one"></div><div class="auth-orbit orbit-two"></div>
      <div class="auth-poster-copy">
        <span><Sparkles :size="15" /> KICKMATE CAMPUS CLUB</span>
        <h1>เจอกัน<br><em>ในสนาม!</em></h1>
        <p>เข้าสู่คอมมูนิตี้ของคนที่พร้อมชวนกัน<br>ออกไปทำกิจกรรมดี ๆ ในวิทยาลัย</p>
      </div>
      <div class="auth-proof"><ShieldCheck :size="21" /><span><b>ข้อมูลของคุณปลอดภัย</b><small>รหัสผ่านถูกเข้ารหัสก่อนจัดเก็บทุกครั้ง</small></span></div>
    </section>

    <main class="auth-panel">
      <button class="auth-back" @click="$emit('back')"><ArrowLeft :size="18" /> กลับหน้าหลัก</button>
      <div class="auth-form-wrap">
        <div class="auth-heading">
          <span>{{ mode === 'login' ? 'WELCOME BACK' : 'JOIN THE TEAM' }}</span>
          <h2>{{ mode === 'login' ? 'กลับมาแล้ว!' : 'เริ่มเล่นด้วยกัน' }}</h2>
          <p>{{ mode === 'login' ? 'เข้าสู่ระบบเพื่อเข้าร่วมและสร้างกิจกรรม' : 'สร้างบัญชีด้วยข้อมูลนักศึกษาของคุณ' }}</p>
        </div>

        <div class="auth-tabs"><button :class="{active:mode==='login'}" @click="switchMode('login')">เข้าสู่ระบบ</button><button :class="{active:mode==='register'}" @click="switchMode('register')">สมัครสมาชิก</button></div>

        <form @submit.prevent="submit">
          <template v-if="mode === 'register'">
            <label><span>ชื่อที่แสดง</span><div><UserRound :size="18" /><input v-model="form.name" required minlength="2" autocomplete="name" placeholder="เช่น นนท์ ปวช.2" /></div></label>
            <label><span>รหัสนักศึกษา</span><div><ShieldCheck :size="18" /><input v-model="form.studentId" required minlength="4" maxlength="20" autocomplete="username" placeholder="เช่น 67201010001" /></div></label>
            <label><span>อีเมล</span><div><Mail :size="18" /><input v-model="form.email" required type="email" autocomplete="email" placeholder="name@example.com" /></div></label>
          </template>
          <label v-else><span>อีเมลหรือรหัสนักศึกษา</span><div><Mail :size="18" /><input v-model="form.identifier" required autocomplete="username" placeholder="กรอกอีเมลหรือรหัสนักศึกษา" /></div></label>
          <label><span>รหัสผ่าน</span><div><LockKeyhole :size="18" /><input v-model="form.password" required :type="showPassword ? 'text' : 'password'" minlength="8" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" placeholder="อย่างน้อย 8 ตัวอักษร" /><button type="button" :aria-label="showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'" @click="showPassword=!showPassword"><EyeOff v-if="showPassword" :size="18" /><Eye v-else :size="18" /></button></div></label>
          <label v-if="mode === 'register'"><span>ยืนยันรหัสผ่าน</span><div><LockKeyhole :size="18" /><input v-model="form.confirmPassword" required :type="showPassword ? 'text' : 'password'" minlength="8" autocomplete="new-password" placeholder="กรอกรหัสผ่านอีกครั้ง" /></div></label>
          <div v-if="error" class="auth-error" role="alert">{{ error }}</div>
          <button class="auth-submit" :disabled="loading"><span v-if="loading" class="auth-spinner"></span><template v-else>{{ mode === 'login' ? 'เข้าสู่ระบบ' : 'สร้างบัญชี' }} <ArrowRight :size="19" /></template></button>
        </form>
        <p class="auth-switch">{{ mode === 'login' ? 'ยังไม่มีบัญชี?' : 'มีบัญชีแล้ว?' }} <button @click="switchMode(mode === 'login' ? 'register' : 'login')">{{ mode === 'login' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ' }}</button></p>
      </div>
    </main>
  </div>
</template>
