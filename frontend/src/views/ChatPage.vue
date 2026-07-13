<script setup>
import { ArrowLeft, CalendarDays, CheckCheck, ChevronRight, Clock3, Image, Info, MapPin, Menu, MessageCircle, MoreHorizontal, Paperclip, Search, Send, Smile, Sparkles, Volleyball, X } from '@lucide/vue'
import { computed, nextTick, ref } from 'vue'

const props = defineProps({ conversationId: { type: Number, default: 1 } })
const emit = defineEmits(['back', 'home', 'select'])
const draft = ref('')
const query = ref('')
const emojiOpen = ref(false)
const sidebarOpen = ref(false)
const sentMessages = ref([])
const messageArea = ref(null)

const conversations = [
  { id:1, name:'นนท์', initial:'น', activity:'เย็นนี้ เตะบอลกัน!', preview:'เจอกันหน้าโดม 16:20 น. นะ', time:'14:22', online:true, unread:2, color:'#b7ff35' },
  { id:2, name:'มิกซ์', initial:'ม', activity:'ชู้ตบาสหลังเลิกเรียน', preview:'มีลูกบาสให้แล้วครับ', time:'13:48', online:true, unread:0, color:'#75f29a' },
  { id:3, name:'เจน', initial:'จ', activity:'Easy run ชิล ๆ 3K', preview:'วิ่งสลับเดินได้เลยนะ', time:'เมื่อวาน', online:false, unread:0, color:'#e6f66c' },
  { id:4, name:'ปอนด์', initial:'ป', activity:'ตีแบดคู่ หาอีก 2 คน', preview:'โอเคครับ แล้วเจอกัน', time:'เมื่อวาน', online:false, unread:0, color:'#a8e7ff' },
  { id:5, name:'โอม', initial:'อ', activity:'ฟุตบอล 7 คน ทีมช่างยนต์', preview:'ใส่เสื้อสีขาวมาได้เลย', time:'อา.', online:true, unread:0, color:'#d9c0ff' },
  { id:6, name:'ใบเฟิร์น', initial:'บ', activity:'Morning run ก่อนเข้าเรียน', preview:'เริ่มวิ่ง 6:30 ตรงค่ะ', time:'ส.', online:false, unread:0, color:'#ffd89b' },
]
const baseMessages = {
  1:[{from:'them',text:'สวัสดีครับ เห็นกดเข้าร่วมเตะบอลเย็นนี้ 👋',time:'14:18'},{from:'me',text:'สวัสดีครับ ใช่ครับ ต้องเตรียมลูกบอลไปด้วยไหม?',time:'14:19'},{from:'them',text:'ไม่ต้องครับ มีลูกบอลกับเสื้อแบ่งทีมให้แล้ว',time:'14:20'},{from:'them',text:'เจอกันหน้าโดม 16:20 น. นะ',time:'14:22'}],
  2:[{from:'them',text:'หวัดดีครับ สนใจมาเล่นบาสด้วยกันใช่ไหม',time:'13:42'},{from:'me',text:'ใช่ครับ มือใหม่เข้าร่วมได้ไหมครับ?',time:'13:45'},{from:'them',text:'ได้เลย เน้นเล่นสนุก มีลูกบาสให้แล้วครับ',time:'13:48'}],
  3:[{from:'me',text:'pace ประมาณเท่าไรครับ?',time:'16:10'},{from:'them',text:'ชิลมากค่ะ วิ่งสลับเดินได้เลยนะ',time:'16:14'}],
}
const current = computed(() => conversations.find(c => c.id === props.conversationId) || conversations[0])
const filteredConversations = computed(() => conversations.filter(c => `${c.name} ${c.activity}`.toLowerCase().includes(query.value.toLowerCase())))
const messages = computed(() => [...(baseMessages[props.conversationId] || [{from:'them',text:`สวัสดีครับ เรื่องกิจกรรม “${current.value.activity}” สอบถามได้เลยนะ`,time:'12:30'}]), ...sentMessages.value])
const activityInfo = computed(() => ({
  1:['โดมอเนกประสงค์','วันนี้','16:30 – 18:00 น.'],2:['สนามบาส อาคาร 4','วันนี้','17:00 – 18:30 น.'],3:['รอบสนามฟุตบอล','พรุ่งนี้','16:00 – 17:00 น.'],4:['โรงยิม อาคารกีฬา','พรุ่งนี้','15:30 – 17:00 น.'],5:['สนามฟุตบอลใหญ่','16 ก.ค.','16:30 – 18:30 น.'],6:['ลานหน้าเสาธง','17 ก.ค.','06:30 – 07:15 น.'],
}[props.conversationId] || ['โดมอเนกประสงค์','วันนี้','16:30 – 18:00 น.']))

async function send() {
  const text = draft.value.trim()
  if (!text) return
  sentMessages.value.push({ from:'me', text, time:new Date().toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'}) })
  draft.value = ''; emojiOpen.value = false
  await nextTick(); messageArea.value?.scrollTo({ top:messageArea.value.scrollHeight, behavior:'smooth' })
}
function addEmoji(emoji) { draft.value += emoji; emojiOpen.value=false }
function chooseConversation(id) { sidebarOpen.value=false; sentMessages.value=[]; emit('select',id) }
</script>

<template>
  <div class="chat-page">
    <header class="chat-nav">
      <button class="chat-back" @click="emit('back')"><ArrowLeft :size="19" /> กลับหน้ากิจกรรม</button>
      <button class="chat-brand" @click="emit('home')"><span class="ch-logo"><i></i><i></i><i></i></span><b>KickMate</b><span>Messages</span></button>
      <div><span><i></i> พร้อมใช้งาน</span><button><MoreHorizontal /></button></div>
    </header>

    <main class="chat-shell">
      <aside class="conversation-sidebar" :class="{open:sidebarOpen}">
        <div class="conversation-title"><div><span>ข้อความ</span><h1>แชตของฉัน</h1></div><button class="close-conversations" @click="sidebarOpen=false"><X /></button></div>
        <label class="conversation-search"><Search /><input v-model="query" placeholder="ค้นหาแชต..." /></label>
        <div class="conversation-filter"><button class="active">ทั้งหมด</button><button>ยังไม่ได้อ่าน <i>2</i></button></div>
        <div class="conversation-list">
          <button v-for="chat in filteredConversations" :key="chat.id" :class="{active:chat.id===conversationId}" @click="chooseConversation(chat.id)">
            <span class="chat-avatar" :style="{background:chat.color}">{{ chat.initial }}<i v-if="chat.online"></i></span>
            <span class="chat-preview"><span><b>{{ chat.name }}</b><small>{{ chat.time }}</small></span><em>{{ chat.activity }}</em><p>{{ chat.preview }}</p></span><strong v-if="chat.unread">{{ chat.unread }}</strong>
          </button>
        </div>
        <div v-if="!filteredConversations.length" class="no-conversation"><Search /><b>ไม่พบแชตที่ค้นหา</b></div>
      </aside>

      <section class="message-panel">
        <header class="message-header">
          <button class="open-conversations" @click="sidebarOpen=true"><Menu /></button>
          <span class="chat-avatar" :style="{background:current.color}">{{ current.initial }}<i v-if="current.online"></i></span>
          <div><h2>{{ current.name }}</h2><p><i></i>{{ current.online ? 'ออนไลน์อยู่' : 'ใช้งานล่าสุดเมื่อวาน' }}</p></div>
          <button class="message-info"><Info /></button>
        </header>

        <div ref="messageArea" class="message-area">
          <div class="activity-chat-label"><span><Volleyball /></span><div><small>สนทนาเกี่ยวกับกิจกรรม</small><b>{{ current.activity }}</b></div><button @click="emit('back')">ดูรายละเอียด <ChevronRight /></button></div>
          <div class="date-divider"><span>วันนี้</span></div>
          <div v-for="(message,index) in messages" :key="index" class="message-row" :class="message.from">
            <span v-if="message.from==='them'" class="mini-chat-avatar" :style="{background:current.color}">{{ current.initial }}</span>
            <div><p>{{ message.text }}</p><span>{{ message.time }} <CheckCheck v-if="message.from==='me'" /></span></div>
          </div>
          <div v-if="current.online" class="typing"><span :style="{background:current.color}">{{current.initial}}</span><i></i><i></i><i></i></div>
        </div>

        <footer class="message-composer">
          <div class="attachment-row"><button><Paperclip /> แนบไฟล์</button><button><Image /> รูปภาพ</button></div>
          <div class="composer-box"><textarea v-model="draft" rows="1" placeholder="พิมพ์ข้อความถึงเพื่อน..." @keydown.enter.exact.prevent="send"></textarea><button class="emoji-button" @click="emojiOpen=!emojiOpen"><Smile /></button><button class="send-button" :disabled="!draft.trim()" @click="send"><Send /></button><Transition name="emoji-pop"><div v-if="emojiOpen" class="emoji-picker"><button v-for="emoji in ['👋','⚽','👍','😊','🔥','💚','🏃','🏀']" :key="emoji" @click="addEmoji(emoji)">{{emoji}}</button></div></Transition></div>
          <small>กด Enter เพื่อส่ง • กรุณาพูดคุยอย่างสุภาพ</small>
        </footer>
      </section>

      <aside class="chat-context">
        <span class="context-label"><Sparkles /> ACTIVITY INFO</span>
        <div class="context-poster"><span>{{ current.activity.includes('บาส') ? 'บาสเกตบอล' : current.activity.includes('run') || current.activity.includes('วิ่ง') ? 'วิ่ง' : 'ฟุตบอล' }}</span><Volleyball /><small>KICKMATE<br>OPEN PLAY</small></div>
        <h3>{{ current.activity }}</h3>
        <div class="context-info"><span><MapPin />{{ activityInfo[0] }}</span><span><CalendarDays />{{ activityInfo[1] }}</span><span><Clock3 />{{ activityInfo[2] }}</span></div>
        <button @click="emit('back')">ดูรายละเอียดกิจกรรม <ChevronRight /></button>
        <div class="chat-safety"><Sparkles /><p><b>คุยกันอย่างปลอดภัย</b><br>ไม่นัดหมายนอกพื้นที่วิทยาลัยโดยไม่แจ้งผู้ดูแล</p></div>
      </aside>
    </main>
  </div>
</template>
