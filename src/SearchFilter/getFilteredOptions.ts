import { matchSorter } from 'match-sorter'
import { Option } from './types'
import { SEARCH_FILTER_ID } from './constants'

// `searchFirst` puts the typed text first (the top level of the search bar: Enter searches for
// it, the arrow keys reach the suggestions); otherwise it is last
export const getFilteredOptions = (
  options: Option[],
  search: string,
  isCustomAllowed: boolean,
  searchFirst = false,
) => {
  // filter out options that don't match the search in any of the fields

  // no search? return all the main options
  if (!search) return options.filter((option) => !option.searchOnly)

  // Split the search string into individual words, ignoring extra whitespace
  const searchWords = search.trim().toLowerCase().split(/\s+/)

  // Iteratively filter the options for each word in the search query
  let matched = options

  for (const word of searchWords) {
    if (!word) continue

    matched = matchSorter(matched, word, {
      keys: [
        { key: 'label', threshold: matchSorter.rankings.CONTAINS },
        {
          key: (option) => (option.parentId ? option.label : option.searchLabel),
          threshold: matchSorter.rankings.CONTAINS,
        },
        { key: (option) => option.searchTerms ?? [], threshold: matchSorter.rankings.CONTAINS },
      ],
      baseSort: (a, b) => {
        const aIsRoot = !a.item.searchOnly
        const bIsRoot = !b.item.searchOnly

        // 1. Prioritize root-level filters over nested children
        if (aIsRoot && !bIsRoot) return -1
        if (!aIsRoot && bIsRoot) return 1

        // 2. Fallback to standard alphabetical sort for items of the same level
        return String(a.rankedValue).localeCompare(String(b.rankedValue))
      },
    })
  }

  // Root options should remain the primary navigation targets when both a
  // group and its searchable children match the same query.
  matched = [
    ...matched.filter((option) => !option.searchOnly),
    ...matched.filter((option) => option.searchOnly),
  ]

  // Matches at the start of a word ("Me" for "me") come before matches inside a word ("Comment"),
  // whatever their level: otherwise the many fields containing the text push the value out of view.
  const startsWords = (option: Option) => {
    const words = (option.searchLabel ?? option.label).toLowerCase().split(/[^\p{L}\p{N}]+/u)
    return searchWords.every((word) => words.some((labelWord) => labelWord.startsWith(word)))
  }
  const tier = (option: Option) => (startsWords(option) ? 0 : 1)

  // Within each, keep search results in depth order so dividers represent sections rather than
  // individual fields.
  const levelOrder = { group: 0, option: 1, value: 2 }
  const getLevel = (option: Option) =>
    option.isGroup ? 'group' : option.parentId ? 'value' : 'option'
  matched.sort((a, b) => tier(a) - tier(b) || levelOrder[getLevel(a)] - levelOrder[getLevel(b)])

  // if isCustomAllowed, add the custom value to the list
  if (isCustomAllowed && search.trim()) {
    const searchOption: Option = {
      id: 'search',
      label: search,
      icon: 'search',
      values: [],
      parentId: SEARCH_FILTER_ID,
      isCustom: true,
      searchOnly: true,
    }
    if (searchFirst) matched.unshift(searchOption)
    else matched.push(searchOption)
  }

  return matched
}
