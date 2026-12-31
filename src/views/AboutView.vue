<template>
  <div class="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 py-12">
    <div class="container mx-auto px-4 max-w-3xl">
      <div class="bg-white rounded-3xl shadow-soft-lg p-8 md:p-12 animate-fade-in">
        <h1 class="text-3xl md:text-4xl font-display font-bold text-neutral-800 mb-6">Over ons</h1>
        <p class="text-lg text-neutral-700 mb-4">
          CoachMatch helpt je een Nederlandse coach te vinden die past bij de gebieden in je leven
          die aandacht vragen. Je vult een korte vragenlijst in en krijgt coaches te zien die daarbij aansluiten.
        </p>
        <p class="text-lg text-neutral-700 mb-8">
          De gegevens van coaches komen uit openbare bronnen. Kijk daarom altijd zelf of een coach bij je past.
        </p>
        <router-link
          to="/questionnaire"
          class="inline-block bg-primary-500 hover:bg-primary-600 text-white font-semibold px-6 py-3 rounded-xl"
        >
          Start met de vragenlijst
        </router-link>
      </div>
    </div>
  </div>
</template>
