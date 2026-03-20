import { ref } from 'vue'
import { defineStore } from 'pinia'

export type QuizQuestion = {
  id: string
  question_text: string
  options: string[]
  correct_option_index: number
  explanation: string
}

export const usePracticeStore = defineStore('practice', () => {
  const questions = ref<QuizQuestion[]>([])
  const currentAnswers = ref<Record<string, number>>({})
  const isFinished = ref(false)

  const setupQuiz = (newQuestions: QuizQuestion[]) => {
    questions.value = newQuestions
    currentAnswers.value = {}
    isFinished.value = false
  }

  const answerQuestion = (questionId: string, optionIndex: number) => {
    currentAnswers.value[questionId] = optionIndex
  }

  const finishQuiz = () => {
    isFinished.value = true
  }

  const getScore = () => {
    let score = 0
    questions.value.forEach(q => {
      if (currentAnswers.value[q.id] === q.correct_option_index) {
        score++
      }
    })
    return score
  }

  return { 
    questions, 
    currentAnswers, 
    isFinished, 
    setupQuiz, 
    answerQuestion, 
    finishQuiz, 
    getScore 
  }
})
