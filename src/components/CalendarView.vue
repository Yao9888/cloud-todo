<script setup>
import { ref, computed } from 'vue'
import { useTaskStore } from '../stores/task'

const taskStore = useTaskStore()

// 当前显示的月份
const currentMonth = ref(new Date())

// 计算属性
const tasks = computed(() => taskStore.tasks)

// 月份信息
const year = computed(() => currentMonth.value.getFullYear())
const month = computed(() => currentMonth.value.getMonth())
const monthName = computed(() => {
  return currentMonth.value.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })
})

// 生成日历网格
const calendarDays = computed(() => {
  const firstDay = new Date(year.value, month.value, 1)
  const lastDay = new Date(year.value, month.value + 1, 0)
  
  // 当月第一天是周几（0=周日，6=周六）
  const firstDayOfWeek = firstDay.getDay()
  
  // 上个月需要显示的天数
  const prevMonthLastDay = new Date(year.value, month.value, 0).getDate()
  
  const days = []
  
  // 添加上个月的日期
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i
    const date = new Date(year.value, month.value - 1, day)
    days.push({
      day,
      date,
      isCurrentMonth: false,
      isToday: isToday(date),
      tasks: getTasksForDate(date)
    })
  }
  
  // 添加当月的日期
  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year.value, month.value, day)
    days.push({
      day,
      date,
      isCurrentMonth: true,
      isToday: isToday(date),
      tasks: getTasksForDate(date)
    })
  }
  
  // 添加下个月的日期（补齐 6 行）
  const remainingDays = 42 - days.length // 6 行 x 7 天 = 42
  for (let day = 1; day <= remainingDays; day++) {
    const date = new Date(year.value, month.value + 1, day)
    days.push({
      day,
      date,
      isCurrentMonth: false,
      isToday: isToday(date),
      tasks: getTasksForDate(date)
    })
  }
  
  return days
})

// 星期标题
const weekDays = ['日', '一', '二', '三', '四', '五', '六']

// 方法
function isToday(date) {
  const today = new Date()
  return date.toDateString() === today.toDateString()
}

function getTasksForDate(date) {
  const dateStr = date.toISOString().split('T')[0]
  return tasks.value.filter(task => task.dueDate === dateStr)
}

function prevMonth() {
  currentMonth.value = new Date(year.value, month.value - 1, 1)
}

function nextMonth() {
  currentMonth.value = new Date(year.value, month.value + 1, 1)
}

function goToToday() {
  currentMonth.value = new Date()
}

function selectDate(dayInfo) {
  if (!dayInfo.isCurrentMonth) {
    if (dayInfo.date < new Date()) {
      prevMonth()
    } else {
      nextMonth()
    }
  }
}

// 获取任务颜色
function getTaskColor(task) {
  if (task.completed) return '#9ca3af'
  if (task.priority === 'urgent') return '#ef4444'
  if (task.priority === 'high') return '#f97316'
  if (task.priority === 'low') return '#3b82f6'
  return '#10b981'
}
</script>

<template>
  <div class="calendar-view hand-drawn-card">
    <!-- 日历头部 -->
    <div class="calendar-header">
      <button class="hand-drawn-btn icon-btn" @click="prevMonth">
        ◀
      </button>
      
      <h2 class="handwritten-title calendar-title">
        {{ monthName }}
      </h2>
      
      <div class="calendar-actions">
        <button class="hand-drawn-btn" @click="goToToday">
          今天
        </button>
        <button class="hand-drawn-btn icon-btn" @click="nextMonth">
          ▶
        </button>
      </div>
    </div>

    <!-- 星期标题 -->
    <div class="calendar-weekdays">
      <div 
        v-for="day in weekDays" 
        :key="day"
        class="weekday"
      >
        {{ day }}
      </div>
    </div>

    <!-- 日历网格 -->
    <div class="calendar-grid">
      <div 
        v-for="(dayInfo, index) in calendarDays" 
        :key="index"
        class="calendar-day"
        :class="{ 
          'current-month': dayInfo.isCurrentMonth,
          'today': dayInfo.isToday,
          'has-tasks': dayInfo.tasks.length > 0
        }"
        @click="selectDate(dayInfo)"
      >
        <div class="day-number">
          {{ dayInfo.day }}
        </div>
        
        <!-- 任务点 -->
        <div class="day-tasks">
          <div 
            v-for="task in dayInfo.tasks.slice(0, 3)" 
            :key="task.id"
            class="task-dot"
            :style="{ backgroundColor: getTaskColor(task) }"
            :title="task.title"
          ></div>
          
          <div v-if="dayInfo.tasks.length > 3" class="more-tasks">
            +{{ dayInfo.tasks.length - 3 }}
          </div>
        </div>
        
        <!-- 今日标记 -->
        <div v-if="dayInfo.isToday" class="today-badge">
          今天
        </div>
      </div>
    </div>

    <!-- 图例 -->
    <div class="calendar-legend">
      <div class="legend-item">
        <div class="legend-dot" style="background: #ef4444;"></div>
        <span>紧急</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #f97316;"></div>
        <span>高优先级</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #10b981;"></div>
        <span>普通</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #3b82f6;"></div>
        <span>低优先级</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #9ca3af;"></div>
        <span>已完成</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar-view {
  padding: 1.5rem;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
  gap: 1rem;
}

.calendar-title {
  font-size: 1.5rem;
  min-width: 200px;
  text-align: center;
}

.calendar-actions {
  display: flex;
  gap: 0.5rem;
}

/* 星期标题 */
.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.weekday {
  text-align: center;
  font-weight: 600;
  color: var(--theme-text-light);
  padding: 0.5rem;
  font-size: 0.875rem;
}

/* 日历网格 */
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.5rem;
}

.calendar-day {
  aspect-ratio: 1;
  min-height: 80px;
  border: 2px solid var(--theme-border);
  border-radius: 12px;
  padding: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  background: var(--theme-surface);
}

.calendar-day:not(.current-month) {
  opacity: 0.4;
}

.calendar-day:hover {
  border-color: var(--theme-primary);
  transform: scale(1.05);
  z-index: 1;
}

.calendar-day.today {
  border-color: var(--theme-primary-dark);
  background: var(--theme-primary-light);
}

.calendar-day.has-tasks {
  border-width: 3px;
}

.day-number {
  font-weight: 600;
  font-size: 0.875rem;
  margin-bottom: 0.25rem;
}

.day-tasks {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.task-dot {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  flex-shrink: 0;
}

.more-tasks {
  font-size: 0.75rem;
  color: var(--theme-text-light);
  text-align: center;
  font-weight: 600;
}

.today-badge {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  background: var(--theme-primary-dark);
  color: white;
  font-size: 0.625rem;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 600;
}

/* 图例 */
.calendar-legend {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 2px solid var(--theme-border);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: var(--theme-text-light);
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

/* 响应式 */
@media (max-width: 768px) {
  .calendar-view {
    padding: 1rem;
  }
  
  .calendar-header {
    flex-wrap: wrap;
  }
  
  .calendar-title {
    order: 3;
    margin-top: 0.5rem;
  }
  
  .calendar-grid {
    gap: 0.25rem;
  }
  
  .calendar-day {
    min-height: 60px;
    padding: 0.25rem;
  }
  
  .day-number {
    font-size: 0.75rem;
  }
  
  .task-dot {
    height: 4px;
  }
  
  .calendar-legend {
    flex-wrap: wrap;
    gap: 1rem;
  }
}

@media (max-width: 480px) {
  .calendar-day {
    min-height: 50px;
  }
  
  .weekday {
    font-size: 0.75rem;
    padding: 0.25rem;
  }
}
</style>
