import { defineStore } from 'pinia'
import { getAreaDisplayName } from '@/utils/areas'

/**
 * Store for managing coaches data and matching logic
 * Handles coach filtering, matching algorithm, and selections
 */
export const useCoachesStore = defineStore({
    id: 'coaches',

    state: () => ({
        allCoaches: [],                    // Full list of all coaches (loaded from API)
        matchedCoaches: [],                // Top matches for user answers
        rankedCoaches: [],                 // All coaches scored, best first (filters search this)
        selectedCoach: null,               // Currently selected coach for detail view
        loading: false,                    // Loading state for async operations
        error: null,                       // Error state for async operations
        filters: {
            location: '',
            maxPrice: null,
            minRating: 0,
            specialty: ''
        }
    }),

    getters: {
        /**
         * Get filtered coaches based on current filter settings
         * @returns {Array} Filtered coach list
         */
        filteredCoaches: (state) => {
            // Filter the whole ranking, not just the top 8, so a city or price
            // filter still finds coaches further down the list
            const isMatched = state.matchedCoaches.length > 0
            let coaches = state.rankedCoaches.length > 0
                ? state.rankedCoaches
                : isMatched ? state.matchedCoaches : state.allCoaches

            // Filter by location
            if (state.filters.location) {
                coaches = coaches.filter(coach =>
                    (coach.city || coach.location || '').toLowerCase().includes(state.filters.location.toLowerCase())
                )
            }

            // Filter by max price
            if (state.filters.maxPrice) {
                coaches = coaches.filter(coach => coach.price <= state.filters.maxPrice)
            }

            // Filter by minimum rating
            if (state.filters.minRating) {
                coaches = coaches.filter(coach => coach.rating >= state.filters.minRating)
            }

            // Filter by specialty
            if (state.filters.specialty) {
                coaches = coaches.filter(coach =>
                    coach.specialties.includes(state.filters.specialty)
                )
            }

            return isMatched ? coaches.slice(0, 8) : coaches
        },

        /**
         * Get top-rated coaches
         * @returns {Array} Top 3 highest rated coaches
         */
        topRatedCoaches: (state) => {
            return [...state.allCoaches]
                .sort((a, b) => b.rating - a.rating)
                .slice(0, 3)
        },

        /**
         * Get all unique locations
         * @returns {Array} Sorted list of unique locations
         */
        availableLocations: (state) => {
            const locations = [...new Set(state.allCoaches.map(coach => coach.city || coach.location).filter(Boolean))]
            return locations.sort()
        },

        /**
         * Get all unique specialties
         * @returns {Array} Sorted list of unique specialties
         */
        availableSpecialties: (state) => {
            const specialties = new Set()
            state.allCoaches.forEach(coach => {
                coach.specialties.forEach(specialty => specialties.add(specialty))
            })
            return Array.from(specialties).sort()
        }
    },

    actions: {
        /**
         * Fetch all coaches from the API
         * Sets allCoaches to the returned data
         */
        async fetchCoaches() {
            this.loading = true
            this.error = null
            try {
                const response = await fetch('/api/coaches')
                if (!response.ok) {
                    throw new Error(`API fout: ${response.status}`)
                }
                const data = await response.json()
                // Keep coaches fetched one by one (deep link) that are not in the list
                const listedIds = new Set(data.coaches.map(c => c.id))
                this.allCoaches = [...data.coaches, ...this.allCoaches.filter(c => !listedIds.has(c.id))]
            } catch (err) {
                // Show a Dutch message, never the raw browser error
                this.error = 'Kon de coaches niet laden. Controleer je internetverbinding en probeer het opnieuw.'
            } finally {
                this.loading = false
            }
        },

        /**
         * Fetch a single coach by ID from the API
         * Used as fallback when allCoaches is not yet loaded (e.g. direct URL access)
         * @param {number} id - Coach ID
         */
        async fetchCoachById(id) {
            this.loading = true
            this.error = null
            try {
                const response = await fetch(`/api/coaches?id=${id}`)
                if (!response.ok) {
                    throw new Error(response.status === 404 ? 'not-found' : 'load-failed')
                }
                const data = await response.json()
                // Merge fetched coach into allCoaches if not already present
                if (!this.allCoaches.find(c => c.id === data.id)) {
                    this.allCoaches = [...this.allCoaches, data]
                }
                return data
            } catch (err) {
                this.error = err.message === 'not-found'
                    ? 'Coach niet gevonden'
                    : 'Kon de coach niet laden. Controleer je internetverbinding en probeer het opnieuw.'
                return null
            } finally {
                this.loading = false
            }
        },

        /**
         * Match coaches based on user questionnaire answers
         * Uses intelligent scoring algorithm based on satisfaction levels
         * @param {Object} userAnswers - User's questionnaire answers
         */
        matchCoaches(userAnswers) {
            // Map questionnaire areas to coach specialties
            const areaToSpecialtyMap = {
                werk: ['werk', 'carriere', 'burnout', 'leiderschap', 'carrierewisseling'],
                sociaal: ['sociaal', 'zelfvertrouwen', 'angst', 'netwerken', 'communicatie'],
                relatie: ['relatie', 'communicatie', 'gezin', 'zelfliefde'],
                financieel: ['financieel', 'ondernemerschap', 'doelen'],
                geluk: ['geluk', 'mindfulness', 'stress', 'persoonlijke groei'],
                gezondheid: ['gezondheid', 'lifestyle', 'energie', 'burnout', 'balans'],
                praktisch: ['praktisch', 'timemanagement', 'productiviteit']
            }

            // Calculate match score for each coach
            const scoredCoaches = this.allCoaches.map(coach => {
                let score = 0
                let matchReasons = []

                // Check each life area
                Object.entries(userAnswers).forEach(([area, satisfaction]) => {
                    // Lower satisfaction = higher priority for that area
                    if (satisfaction < 60 && areaToSpecialtyMap[area]) {
                        // Check if coach specializes in this area
                        const hasSpecialty = coach.specialties.some(specialty =>
                            areaToSpecialtyMap[area].includes(specialty)
                        )

                        if (hasSpecialty) {
                            // Weight by how low the satisfaction is (more urgent = higher score)
                            const urgencyWeight = (60 - satisfaction) / 10
                            score += urgencyWeight * 10

                            // Add match reason
                            const areaName = this.getAreaDisplayName(area)
                            matchReasons.push(`Expert in ${areaName}`)
                        }
                    }
                })

                // Bonus points for high ratings
                score += (coach.rating || 0) * 2

                // Bonus points for experience
                score += (coach.experience || 0) * 0.5

                // Bonus for high review count (trust signal)
                score += coach.reviewCount > 0 ? Math.log(coach.reviewCount) * 2 : 0

                return {
                    ...coach,
                    matchScore: score,
                    matchReasons: matchReasons
                }
            })

            // Sort by match score and take top matches
            this.rankedCoaches = scoredCoaches.sort((a, b) => b.matchScore - a.matchScore)
            this.matchedCoaches = this.rankedCoaches.slice(0, 8) // Show top 8 matches
        },

        /**
         * Get display name for area (delegates to shared util)
         */
        getAreaDisplayName,

        /**
         * Select a coach for detailed view
         * @param {number} coachId - ID of coach to select
         */
        selectCoach(coachId) {
            this.selectedCoach = this.allCoaches.find(coach => coach.id === coachId)
        },

        /**
         * Clear selected coach
         */
        clearSelection() {
            this.selectedCoach = null
        },

        /**
         * Update filters
         * @param {Object} newFilters - New filter values
         */
        updateFilters(newFilters) {
            this.filters = { ...this.filters, ...newFilters }
        },

        /**
         * Reset all filters
         */
        resetFilters() {
            this.filters = {
                location: '',
                maxPrice: null,
                minRating: 0,
                specialty: ''
            }
        },

        /**
         * Get coach by ID — checks local state first, then falls back to API
         * @param {number} id - Coach ID
         * @returns {Object|null} Coach object or null
         */
        getCoachById(id) {
            return this.allCoaches.find(coach => coach.id === id) || null
        }
    }
})
