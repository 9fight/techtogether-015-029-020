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
const fieldErrors = reactive({ name: '', studentId: '', email: '', identifier: '', password: '', confirmPassword: '' })
const allowedEmailDomains = ['gmail.com', 'loeitech.ac.th']
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const studentIdPattern = /^[A-Za-z0-9-]{4,20}$/

function allowedEmail(value) {
  const email = value.trim().toLowerCase()
  return emailPattern.test(email) && allowedEmailDomains.includes(email.split('@').at(-1))
}

function validateField(field) {
  const value = form[field]?.trim() || ''
  let message = ''
  if (field === 'name' && (value.length < 2 || value.length > 50)) message = 'กรอกชื่อที่แสดง 2-50 ตัวอักษร'
  if (field === 'studentId' && !studentIdPattern.test(value)) message = 'ใช้ตัวอักษร ตัวเลข หรือขีดกลาง จำนวน 4-20 ตัว'
  if (field === 'email' && !allowedEmail(value)) message = 'ใช้อีเมล @gmail.com หรือ @loeitech.ac.th เท่านั้น'
  if (field === 'identifier') {
    if (!value) message = 'กรอกอีเมลหรือรหัสนักศึกษา'
    else if (value.includes('@') && !allowedEmail(value)) message = 'ใช้อีเมล @gmail.com หรือ @loeitech.ac.th'
    else if (!value.includes('@') && !studentIdPattern.test(value)) message = 'รูปแบบรหัสนักศึกษาไม่ถูกต้อง'
  }
  if (field === 'password') {
    if (form.password.length < 8 || form.password.length > 72) message = 'รหัสผ่านต้องมี 8-72 ตัวอักษร'
    else if (mode.value === 'register' && (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))) message = 'ต้องมีตัวอักษรและตัวเลขอย่างน้อยอย่างละ 1 ตัว'
    else if (/\s/.test(form.password)) message = 'รหัสผ่านต้องไม่มีช่องว่าง'
  }
  if (field === 'confirmPassword' && form.confirmPassword !== form.password) message = 'ยืนยันรหัสผ่านไม่ตรงกัน'
  fieldErrors[field] = message
  return !message
}

function validateForm() {
  const fields = mode.value === 'register'
    ? ['name', 'studentId', 'email', 'password', 'confirmPassword']
    : ['identifier', 'password']
  return fields.map(validateField).every(Boolean)
}

function clearField(field) {
  fieldErrors[field] = ''
  error.value = ''
}

function switchMode(nextMode) {
  mode.value = nextMode
  error.value = ''
  Object.keys(fieldErrors).forEach(field => { fieldErrors[field] = '' })
  history.replaceState({}, '', nextMode === 'register' ? '/register' : '/login')
}

async function submit() {
  error.value = ''
  if (!validateForm()) return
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

        <form novalidate @submit.prevent="submit">
          <template v-if="mode === 'register'">
            <label :class="{'has-error':fieldErrors.name}"><span>ชื่อที่แสดง</span><div><UserRound :size="18" /><input v-model="form.name" maxlength="50" autocomplete="name" placeholder="เช่น นนท์ ปวช.2" @input="clearField('name')" @blur="validateField('name')" /></div><small v-if="fieldErrors.name" class="auth-field-error">{{ fieldErrors.name }}</small></label>
            <label :class="{'has-error':fieldErrors.studentId}"><span>รหัสนักศึกษา</span><div><ShieldCheck :size="18" /><input v-model="form.studentId" maxlength="20" autocomplete="username" placeholder="เช่น 67201010001" @input="clearField('studentId')" @blur="validateField('studentId')" /></div><small v-if="fieldErrors.studentId" class="auth-field-error">{{ fieldErrors.studentId }}</small></label>
            <label :class="{'has-error':fieldErrors.email}"><span>อีเมล</span><div><Mail :size="18" /><input v-model="form.email" type="email" autocomplete="email" placeholder="name@gmail.com หรือ name@loeitech.ac.th" @input="clearField('email')" @blur="validateField('email')" /></div><small v-if="fieldErrors.email" class="auth-field-error">{{ fieldErrors.email }}</small><small v-else class="auth-field-hint">รองรับ @gmail.com และ @loeitech.ac.th</small></label>
          </template>
          <label v-else :class="{'has-error':fieldErrors.identifier}"><span>อีเมลหรือรหัสนักศึกษา</span><div><Mail :size="18" /><input v-model="form.identifier" autocomplete="username" placeholder="name@gmail.com หรือรหัสนักศึกษา" @input="clearField('identifier')" @blur="validateField('identifier')" /></div><small v-if="fieldErrors.identifier" class="auth-field-error">{{ fieldErrors.identifier }}</small></label>
          <label :class="{'has-error':fieldErrors.password}"><span>รหัสผ่าน</span><div><LockKeyhole :size="18" /><input v-model="form.password" :type="showPassword ? 'text' : 'password'" maxlength="72" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" placeholder="8-72 ตัวอักษร" @input="clearField('password')" @blur="validateField('password')" /><button type="button" :aria-label="showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'" @click="showPassword=!showPassword"><EyeOff v-if="showPassword" :size="18" /><Eye v-else :size="18" /></button></div><small v-if="fieldErrors.password" class="auth-field-error">{{ fieldErrors.password }}</small><small v-else-if="mode === 'register'" class="auth-field-hint">ต้องมีตัวอักษรและตัวเลข ไม่มีช่องว่าง</small></label>
          <label v-if="mode === 'register'" :class="{'has-error':fieldErrors.confirmPassword}"><span>ยืนยันรหัสผ่าน</span><div><LockKeyhole :size="18" /><input v-model="form.confirmPassword" :type="showPassword ? 'text' : 'password'" maxlength="72" autocomplete="new-password" placeholder="กรอกรหัสผ่านเดิมอีกครั้ง" @input="clearField('confirmPassword')" @blur="validateField('confirmPassword')" /></div><small v-if="fieldErrors.confirmPassword" class="auth-field-error">{{ fieldErrors.confirmPassword }}</small></label>
          <div v-if="error" class="auth-error" role="alert">{{ error }}</div>
          <button class="auth-submit" :disabled="loading"><span v-if="loading" class="auth-spinner"></span><template v-else>{{ mode === 'login' ? 'เข้าสู่ระบบ' : 'สร้างบัญชี' }} <ArrowRight :size="19" /></template></button>
        </form>
        <p class="auth-switch">{{ mode === 'login' ? 'ยังไม่มีบัญชี?' : 'มีบัญชีแล้ว?' }} <button @click="switchMode(mode === 'login' ? 'register' : 'login')">{{ mode === 'login' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ' }}</button></p>
      </div>
    </main>
  </div>
</template>
