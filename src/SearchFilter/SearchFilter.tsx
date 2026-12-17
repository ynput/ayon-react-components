import { useEffect, useMemo, useRef, useState, useImperativeHandle, forwardRef } from 'react'

import { Filter, FilterOperator, Option, SearchFilterGroupOption } from './types'
import * as Styled from './SearchFilter.styled'
import { SearchFilterItem, SearchFilterItemProps } from './SearchFilterItem/SearchFilterItem'
import SearchFilterDropdown, {
  getIsValueSelected,
  SearchFilterDropdownProps,
  SearchFilterDropdownRef,
} from './SearchFilterDropdown/SearchFilterDropdown'
import { useCompactDisplay } from './hooks/useCompactDisplay'
import { buildFilterId } from './buildFilterId'
import { getFilterFromId } from './getFilterFromId'
import { getFilteredOptions } from './getFilteredOptions'
import doesFilterExist from './doesFilterExist'
import { Icon, IconType } from '../Icon'
import clsx from 'clsx'
import { SEARCH_FILTER_ID } from './constants'
import {
  LazyValuesState,
  getCurrentValues,
  getDisplayValues,
  getLoadErrorMessage,
  mergeLoadedValues,
  withLazyValues,
} from './lazyValues'

const sortSelectedToTopFields = ['assignee', 'taskType']

export type SearchFilterQuickAction =
  | string
  | {
      id: string
      icon?: string
      label?: string
      tooltip?: string
      active?: boolean
      values?: string[]
    }

const getGroupMenuId = (groupName: string) => `group-${groupName}`

export interface SearchFilterProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  filters: Filter[]
  onChange: (filters: Filter[]) => void
  options: Option[]
  groupOptions?: SearchFilterGroupOption[]
  quickActions?: SearchFilterQuickAction[]
  onQuickAction?: (id: string) => void
  compact?: boolean // shrink the bar to 28px with smaller padding/text (left search icon stays normal)
  onFinish?: (filters: Filter[]) => void
  // live search text plus the filter whose value dropdown is open (null at root level and in group menus)
  onSearchChange?: (search: string, filter: string | null) => void
  enableGlobalSearch?: boolean
  globalSearchConfig?: {
    enableMultiple?: boolean
  }
  enableSearchChildren?: boolean // when searching, children of the options will also be shown
  allowedSearchChildren?: string[] // when searching, only these children will be shown
  enableMultipleSameFilters?: boolean
  enableAutosuggestion?: boolean
  rootOperator?: FilterOperator
  onRootOperatorChange?: (operator: FilterOperator) => void
  disabledFilters?: string[] // filters that should be disabled from adding, editing, or removing
  preserveOrderFields?: string[]
  pt?: {
    dropdown?: Partial<SearchFilterDropdownProps>
    item?: Partial<SearchFilterItemProps>
    searchBar?: React.HTMLAttributes<HTMLDivElement>
    backdrop?: React.HTMLAttributes<HTMLDivElement>
  }
}

export interface SearchFilterRef {
  open: () => void
  close: () => void
  openFilter: (optionId: string) => void
  getContainerElement: () => HTMLDivElement | null
  getFiltersBarElement: () => HTMLDivElement | null
}

export const SearchFilter = forwardRef<SearchFilterRef, SearchFilterProps>(
  (
    {
      filters = [],
      onChange,
      onFinish,
      onSearchChange,
      options: rawOptions = [],
      groupOptions = [],
      quickActions,
      onQuickAction,
      compact = false,
      enableGlobalSearch = false,
      globalSearchConfig,
      enableSearchChildren = true,
      allowedSearchChildren = undefined,
      enableMultipleSameFilters = false,
      enableAutosuggestion = false,
      rootOperator = 'AND',
      onRootOperatorChange,
      disabledFilters,
      preserveOrderFields,
      pt = {
        dropdown: {},
        item: {},
        searchBar: {},
        backdrop: {},
      },
      ...props
    },
    ref,
  ) => {
    const filtersBarRef = useRef<HTMLDivElement>(null)
    const filtersRef = useRef<HTMLDivElement>(null)
    const dropdownRef = useRef<HTMLUListElement>(null)
    const dropdownApiRef = useRef<SearchFilterDropdownRef>(null)
    const searchInputRef = useRef<HTMLInputElement>(null)
    const containerRef = useRef<HTMLDivElement>(null)
    // ref for the inline search input rendered inside a chip
    const chipSearchRef = useRef<HTMLInputElement>(null)

    const { enableMultiple: enableGlobalSearchMultiple } = globalSearchConfig || {}

    const [lazyValues, setLazyValues] = useState<Record<string, LazyValuesState>>({})

    const options = useMemo(() => withLazyValues(rawOptions, lazyValues), [rawOptions, lazyValues])

    // Caching is left to the consumer (e.g. RTK Query), so every call hits loadValues.
    // Previously loaded values stay visible while reloading, unless loadValuesKey changed.
    const loadOptionValues = (option?: Option) => {
      if (!option?.loadValues) return
      const { id, loadValues, loadValuesKey: key } = option
      // only the latest load of an option may write its result (e.g. after a project switch)
      const request = {}
      const isLatest = (current: Record<string, LazyValuesState>) =>
        current[id]?.request === request

      setLazyValues((current) => ({
        ...current,
        [id]: { status: 'loading', values: getCurrentValues(current[id], key), key, request },
      }))
      // started inside the chain so a synchronous throw also ends in the error state
      Promise.resolve()
        .then(loadValues)
        .then((values) =>
          setLazyValues((current) =>
            isLatest(current)
              ? { ...current, [id]: { status: 'loaded', values, key, request } }
              : current,
          ),
        )
        .catch((error: unknown) =>
          setLazyValues((current) =>
            isLatest(current)
              ? {
                  ...current,
                  [id]: {
                    status: 'error',
                    values: current[id]?.values || [],
                    error: getLoadErrorMessage(error),
                    key,
                    request,
                  },
                }
              : current,
          ),
        )
    }

    const [dropdownParentId, setDropdownParentId] = useState<null | string>(null)
    // options snapshot taken when a menu/panel opens (see dropdownOptions below)
    const [openedOptions, setOptions] = useState<Option[] | null>(null)
    const [search, setSearch] = useState('')
    // in-place editing of a search chip (typing directly in the chip)
    const [editingSearchChipId, setEditingSearchChipId] = useState<string | null>(null)
    // true when editing an existing filter (multi-select); false when creating a new one (single-select auto-close)
    const [isEditingExisting, setIsEditingExisting] = useState(false)
    // index of the currently highlighted dropdown option (React state instead of browser focus)
    const [highlightedOptionIndex, setHighlightedOptionIndex] = useState<number | null>(null)

    // the current pair in a ref, so handlers in the same event see it settled
    const searchStateRef = useRef<{ search: string; parentId: string | null }>({
      search: '',
      parentId: null,
    })

    // null for group menus, they are only navigation and no filter's values are open
    const getOpenFilterId = (parentId: string | null) =>
      options.some(({ group }) => group && getGroupMenuId(getGroupName(group)) === parentId)
        ? null
        : parentId

    // search text and dropdown scope change together, so onSearchChange gets one call per new pair
    const updateSearchState = (changes: { search?: string; parentId?: string | null }) => {
      const previous = searchStateRef.current
      const next = { ...previous, ...changes }
      if (next.search === previous.search && next.parentId === previous.parentId) return
      searchStateRef.current = next
      setSearch(next.search)
      setDropdownParentId(next.parentId)
      const filter = getOpenFilterId(next.parentId)
      if (next.search === previous.search && filter === getOpenFilterId(previous.parentId)) return
      onSearchChange?.(next.search, filter)
    }

    const updateSearch = (next: string) => updateSearchState({ search: next })

    const parentOption = options.find(
      (option) => dropdownParentId && option.id === getFilterFromId(dropdownParentId),
    )
    const parentMenuOption = dropdownParentId
      ? getShownRootOptions(options, groupOptions, disabledFilters).find(
          (option) => option.id === dropdownParentId,
        )
      : undefined
    const isGroupMenu = !!parentMenuOption?.isGroup
    const parentBreadcrumbs = parentOption
      ? [
          ...(parentOption.group
            ? [
                getGroupPresentation(parentOption.group)?.label ||
                  groupOptions.find((group) => group.name === getGroupName(parentOption.group))
                    ?.label ||
                  getGroupName(parentOption.group),
              ]
            : []),
          parentOption.label,
        ]
      : parentMenuOption
      ? [parentMenuOption.label]
      : []

    // Lazy values can arrive after a value panel opened, so they are merged into the snapshot at render
    const loadedParentValues = getCurrentValues(
      dropdownParentId ? lazyValues[getFilterFromId(dropdownParentId)] : undefined,
      parentOption?.loadValuesKey,
    )
    const dropdownOptions = useMemo(
      () =>
        openedOptions && dropdownParentId && loadedParentValues.length
          ? mergeLoadedValues(openedOptions, loadedParentValues, dropdownParentId)
          : openedOptions,
      [openedOptions, dropdownParentId, loadedParentValues],
    )

    const allOptions = useMemo(() => {
      if (!dropdownOptions) return null

      // if we don't want to show children, return the options
      if (!enableSearchChildren) return dropdownOptions

      // Use a for loop to process options in a single pass
      const flattenedOptions = []
      const addedItems = new Set() // Track added items to avoid duplicates

      for (const option of dropdownOptions) {
        if (option.isGroup && option.groupItems) {
          for (const groupOption of option.groupItems) {
            const groupSearchLabel = `${option.label} - ${
              groupOption.search?.label || getGroupFieldLabel(groupOption.label)
            }`

            if (!addedItems.has(groupOption.id)) {
              addedItems.add(groupOption.id)
              flattenedOptions.push({
                ...groupOption,
                searchOnly: true,
                searchLabel: groupSearchLabel,
              })
            }

            if (groupOption.values && groupOption.values.length > 0) {
              for (const value of groupOption.values) {
                const fullId = `${groupOption.id}-${value.id}`
                if (!addedItems.has(fullId)) {
                  addedItems.add(fullId)
                  flattenedOptions.push({
                    ...value,
                    parentId: groupOption.id,
                    tooltip: groupOption.tooltip,
                    searchOnly: true,
                    searchLabel: `${groupSearchLabel} - ${value.label}`,
                  })
                }
              }
            }
          }
        }

        if (
          (!allowedSearchChildren || allowedSearchChildren?.includes(option.id)) &&
          option.type !== 'boolean'
        ) {
          if (option.values && option.values.length > 0) {
            for (const value of option.values) {
              // sometimes value id can be the same but for a different parent so we need to create a unique id
              const fullId = `${option.id}-${value.id}`
              if (!addedItems.has(fullId)) {
                addedItems.add(fullId)
                flattenedOptions.push({
                  ...value,
                  parentId: option.id,
                  tooltip: option.tooltip,
                  searchOnly: true,
                  searchLabel: `${option.label} - ${value.label}`,
                })
              }
            }
          }
        }
      }

      return [...dropdownOptions, ...flattenedOptions]
    }, [dropdownOptions, enableSearchChildren, allowedSearchChildren])

    // Keep focus on the bar input for root and group menus; filter value panels use a chip input.
    useEffect(() => {
      if (dropdownOptions && (!dropdownParentId || isGroupMenu)) searchInputRef.current?.focus()
    }, [dropdownOptions?.map((o) => o.id).join('__'), dropdownParentId, isGroupMenu])

    const suggestedOption = useMemo(() => {
      if (!enableAutosuggestion || !search || !allOptions) return null

      // Use the exact same filtering algorithm as the dropdown
      const filtered = getFilteredOptions(allOptions, search, false)

      // The auto complete shows the top ranked filtered item (skipping custom search option if any)
      return filtered[0] || null
    }, [search, allOptions, enableAutosuggestion])

    const inlineSuggestion = suggestedOption?.label || ''

    const stopChipEditing = () => {
      setEditingSearchChipId(null)
      setIsEditingExisting(false)
    }

    const closeSearch = () => {
      updateSearch('')
      stopChipEditing()
    }

    // pass search when the text changes together with the scope
    const openOptions = (
      options: Option[],
      parentId: string | null,
      search = searchStateRef.current.search,
    ) => {
      setOptions(options)
      updateSearchState({ search, parentId })
    }

    type OpenInitialOptionsConfig = {
      hidable?: boolean
      filters?: Filter[]
      search?: string
    }

    const openInitialOptions = (e?: React.MouseEvent, config?: OpenInitialOptionsConfig) => {
      const { hidable = false, filters = [], search } = config || {}
      e?.stopPropagation()
      if (dropdownOptions?.length && hidable) {
        // if it's already open, close it
        closeOptions()
      } else {
        // open the initial options
        openOptions(getShownRootOptions(options, groupOptions, disabledFilters), null, search)
      }
    }

    // back to the menu a finished filter came from, with the search text cleared
    const openOptionsAfterFilter = (filterId: string, filters: Filter[]) => {
      const option = options.find((candidate) => candidate.id === getFilterFromId(filterId))
      if (option?.group) {
        const groupOption = getShownRootOptions(options, groupOptions, disabledFilters).find(
          (candidate) => candidate.id === getGroupMenuId(getGroupName(option.group)),
        )
        if (groupOption?.groupItems) {
          openOptions(groupOption.groupItems, groupOption.id, '')
          return
        }
      }

      openInitialOptions(undefined, { filters, search: '' })
    }

    const closeOptions = (search = searchStateRef.current.search) => {
      setOptions(null)
      updateSearchState({ search, parentId: null })
    }

    // with enableMultiple: false a commit leaves a single global search chip:
    // the one being edited when keepId names it, otherwise the newest
    const collapseGlobalSearch = (next: Filter[], keepId?: string) => {
      if (globalSearchConfig?.enableMultiple !== false) return next
      const searchIds = next
        .filter((filter) => getFilterFromId(filter.id) === SEARCH_FILTER_ID)
        .map((filter) => filter.id)
      if (searchIds.length < 2) return next
      const keep =
        keepId && searchIds.includes(keepId) ? keepId : searchIds[searchIds.length - 1]
      return next.filter(
        (filter) => getFilterFromId(filter.id) !== SEARCH_FILTER_ID || filter.id === keep,
      )
    }

    const handleClose = (filters: Filter[]) => {
      // remove any filters that have no values
      const updatedFilters = collapseGlobalSearch(
        filters.filter((filter) => filter.values && filter.values.length > 0),
      )
      onChange(updatedFilters)

      // clear the inline search text and close the dropdown
      closeOptions('')
      stopChipEditing()
      // call onClose if it exists
      onFinish && onFinish(updatedFilters)

      // focus the search input after a short delay to ensure it's rendered
      setTimeout(() => searchInputRef.current?.focus(), 10)
    }

    // Replace the compact display logic with the custom hook
    const showIconsOnly = useCompactDisplay({
      containerRef: filtersBarRef,
      contentRef: filtersRef,
      dependencies: [filters],
    })

    const handleOptionSelect: SearchFilterDropdownProps['onSelect'] = (option, config) => {
      const { values, parentId } = option
      const filterOption = !parentId ? findOption(options, option.id) || option : option

      if (option.isGroup && option.groupItems) {
        openOptions(option.groupItems, option.id, '')
        setTimeout(() => searchInputRef.current?.focus(), 0)
        return
      }

      // edit an existing root filter instead of trying to add a duplicate
      if (!parentId && !enableMultipleSameFilters && doesFilterExist(option.id, filters)) {
        const existingFilter = filters.find(
          (filter) => getFilterFromId(filter.id) === getFilterFromId(option.id),
        )
        if (existingFilter) handleEditFilter(existingFilter.id)
        return
      }

      // create new id for the filter so we can add multiple of the same filter name
      const newId = buildFilterId(option.id)

      // boolean options without explicit values are one-click toggles: add
      // immediately with an "on" value and close, instead of opening a values panel
      if (
        !parentId &&
        option.type === 'boolean' &&
        !option.values?.length &&
        !option.loadValues
      ) {
        const addFilter = createFilterState(filterOption, {
          id: newId,
          // value label = filter name so the compact chip (label hidden) reads the
          // filter name instead of "Yes"
          values: [{ id: 'true', label: option.label }],
        })
        const updatedFilters = [...filters, addFilter]
        onChange(updatedFilters)
        handleClose(updatedFilters)
        return
      }

      // check if there is a parent id
      if (parentId) {
        // find the parent filter that's already in the filters
        // if the option is a searchOnly filter, it's parent is in the filters state. Find the parent from the options
        // Find or create parent filter based on option type
        let parentFilter: Filter | null | undefined = null
        if (option.searchOnly) {
          const parentOption = findOption(options, option.parentId)
          if (parentOption) {
            parentFilter = createFilterState(parentOption, {
              id: buildFilterId(option.parentId || ''),
              values: [],
            })
          }
        } else {
          parentFilter = filters.find((filter) => filter.id === parentId)
        }

        // add to the parent filter values
        if (parentFilter) {
          const valueAlreadyExists = parentFilter.values?.some((val) => val.id === option.id)

          const singleSelect =
            !isEditingExisting ||
            parentFilter.singleSelect ||
            (parentFilter.id.includes(SEARCH_FILTER_ID) && !enableGlobalSearchMultiple)

          let updatedValues = singleSelect
            ? [option] // If replace is true, only add the new option
            : valueAlreadyExists && parentFilter.values
            ? // If the option already exists, remove it
              parentFilter.values.filter((val) => val.id !== option.id)
            : // Otherwise, add the new option to the values array
              [...(parentFilter.values || []), option]

          // If we are editing an existing filter and it's a custom value, replace any existing custom values.
          // This prevents adding multiple custom values when editing a custom value in-place.
          if (option.isCustom && isEditingExisting && !singleSelect) {
            updatedValues = [
              (parentFilter.values || []).filter((val) => !val.isCustom),
              option,
            ].flat()
          }

          // if the option is hasValue or noValue, remove all other options
          if (option.id === 'hasValue' || option.id === 'noValue') {
            updatedValues = updatedValues.filter((val) => val.id === option.id)
          } else {
            // remove hasValue and noValue if a specific value is added
            updatedValues = updatedValues.filter(
              (val) => val.id !== 'hasValue' && val.id !== 'noValue',
            )
          }

          // Create a new parent filter with the updated values
          const updatedParentFilter = {
            ...parentFilter,
            values: updatedValues,
          }

          // Update the filters array by replacing the parent filter with the updated one
          const updatedFilters = filters.map((filter) =>
            filter.id === parentId ? updatedParentFilter : filter,
          )

          // If the parent filter is not already in the filters array, add it
          if (!filters.some((filter) => filter.id === parentId)) {
            updatedFilters.push(updatedParentFilter)
          }

          // Call the onChange callback with the updated filters
          onChange(updatedFilters)

          if ((config?.confirm || singleSelect) && !config?.restart) {
            // close the dropdown with the new filters
            handleClose(updatedFilters)
          } else if (config?.restart) {
            // go back to the group menu when this filter belongs to one
            stopChipEditing()
            openOptionsAfterFilter(parentId, updatedFilters)
          }
        }
      } else {
        const addFilter = createFilterState(filterOption, { id: newId, values: [] })

        // add to filters top level
        onChange([...filters, addFilter])
      }

      // if there are values set the next dropdownOptions
      // or the option allows custom values (text), or it loads its values lazily
      if (
        !parentId &&
        ((values && values.length > 0) || option.allowsCustomValues || option.loadValues)
      ) {
        const newOptions = values?.map((value) => ({ ...value, parentId: newId })) || []

        openOptions(newOptions, newId, '')
        loadOptionValues(filterOption)
        // enter inline chip editing mode so the chip's search input drives the value selection
        setEditingSearchChipId(newId)
        setIsEditingExisting(false)
      } else if (!parentId) {
        // root option with no child values (e.g. already fully handled above)
        setEditingSearchChipId(null)
        setIsEditingExisting(false)
      }
      // parentId case: preserve editingSearchChipId — it is cleared by handleClose when done

      // RESET SEARCH
      updateSearch('')
    }

    const handleEditFilter = (id: string) => {
      // find the filter option and set those values
      const filter = filters.find((filter) => filter.id === id)

      // search chips are edited in place (typing directly in the chip), not via the dropdown
      if (filter && getFilterFromId(id) === SEARCH_FILTER_ID) {
        const raw = filter.values?.[0]?.label || String(filter.values?.[0]?.id || '')
        setEditingSearchChipId(id)
        closeOptions(raw.replace(/%/g, '')) // strip LIKE wildcards for display
        return
      }

      // regular filter: enter inline chip editing with the value dropdown open (multi-select)
      setEditingSearchChipId(id)
      setIsEditingExisting(true)

      const firstCustomValue = filter?.values?.find((v) => v.isCustom)
      const customText = firstCustomValue
        ? firstCustomValue.label || String(firstCustomValue.id)
        : ''

      handleEditFilterValues(id, filter, customText)
    }

    // commit in-place search chip edit for SEARCH_FILTER_ID: update its value, or remove if cleared
    const handleSearchChipCommit = () => {
      const id = editingSearchChipId
      if (!id) return
      const text = search.trim()
      const updatedFilters = collapseGlobalSearch(
        text
          ? filters.map((f) => (f.id === id ? { ...f, values: [{ id: text, label: text }] } : f))
          : filters.filter((f) => f.id !== id),
        id,
      )
      closeSearch()
      onChange(updatedFilters)
      onFinish && onFinish(updatedFilters)
    }

    const handleEditFilterValues = (id: string, filter: Filter | undefined, search: string) => {
      if (filter && filter.values && filter.values.length > 0) {
        // Merge options with filter values to include custom values
        const newOptions = mergeOptionsWithFilterValues(filter, options).map((value) => ({
          ...value,
          parentId: id,
          isSelected: getIsValueSelected(value.id, id, filters),
        }))

        const filterName = getFilterFromId(id)
        if (sortSelectedToTopFields.includes(filterName)) {
          // sort selected to top
          newOptions.sort((a, b) => {
            if (a.isSelected && !b.isSelected) return -1
            if (!a.isSelected && b.isSelected) return 1
            return 0
          })
        }
        openOptions(newOptions, id, search)
      } else {
        openOptions(options, id, search)
      }
      loadOptionValues(findOption(options, getFilterFromId(id)))
    }

    // Chips restored with raw ids (e.g. from a URL) need their option's values to show labels.
    // Options with a load entry for the current loadValuesKey are skipped; opening the panel reloads them.
    useEffect(() => {
      // collected first so an option shared by several chips loads once per pass
      const optionsToLoad = new Map<string, Option>()
      filters.forEach((filter) => {
        const option = rawOptions.find((candidate) => candidate.id === getFilterFromId(filter.id))
        if (!option?.loadValues || optionsToLoad.has(option.id)) return
        const entry = lazyValues[option.id]
        if (entry && entry.key === option.loadValuesKey) return
        if (filter.values?.some((value) => value.label === value.id)) {
          optionsToLoad.set(option.id, option)
        }
      })
      optionsToLoad.forEach((option) => loadOptionValues(option))
    }, [filters, rawOptions, lazyValues])

    const handleRemoveFilter = (id: string) => {
      // remove a filter by id
      const updatedFilters = filters.filter((filter) => filter.id !== id)
      onChange(updatedFilters)
      onFinish && onFinish(updatedFilters)
      // close the dropdown and any chip editing state
      if (editingSearchChipId === id) {
        closeOptions('')
        stopChipEditing()
      } else {
        closeOptions()
      }
    }

    const handleInvertFilter = (id: string) => {
      // find the filter and update the inverted value
      const updatedFilters = filters.map((filter) =>
        filter.id === id ? { ...filter, inverted: !filter.inverted } : filter,
      )
      onChange(updatedFilters)
      onFinish && onFinish(updatedFilters)
    }

    const handleFilterOperatorChange = (id: string, operator: FilterOperator) => {
      // update the values-level operator for a single filter
      const updatedFilters = filters.map((filter) =>
        filter.id === id ? { ...filter, operator } : filter,
      )
      onChange(updatedFilters)
      onFinish && onFinish(updatedFilters)
    }

    const handleToggleFilterOperator = (id: string) => {
      const filter = filters.find((f) => f.id === id)
      if (!filter) return
      const newOperator = filter.operator === 'AND' ? 'OR' : 'AND'
      handleFilterOperatorChange(id, newOperator)
    }

    const handleRootOperatorChange = () => {
      // flip the root operator between AND and OR
      const newOperator = rootOperator === 'AND' ? 'OR' : 'AND'
      onRootOperatorChange?.(newOperator)
    }

    // Reset highlighted index when search text or the active dropdown panel changes.
    // When search is non-empty the effective index falls back to 0 (first item auto-highlighted)
    // so we just null out the explicit state and let the derivation handle it.
    useEffect(() => {
      setHighlightedOptionIndex(null)
    }, [search, dropdownParentId])

    // When the dropdown closes entirely, clear any stale highlight.
    useEffect(() => {
      if (!dropdownOptions) setHighlightedOptionIndex(null)
    }, [dropdownOptions])

    // When search is non-empty and nothing has been explicitly highlighted, default to 0.
    const effectiveHighlightedIndex =
      highlightedOptionIndex ?? (search && dropdownOptions ? 0 : null)

    // Get the rendered <li> elements from the dropdown list.
    const getDropdownItems = (): HTMLElement[] =>
      dropdownRef.current
        ? Array.from(dropdownRef.current.querySelectorAll('li:not(.status)'))
        : []

    // Scroll the highlighted item into view if it is not visible.
    useEffect(() => {
      if (effectiveHighlightedIndex !== null && dropdownRef.current) {
        const items = getDropdownItems()
        const activeItem = items[effectiveHighlightedIndex]
        if (activeItem) {
          activeItem.scrollIntoView({ block: 'nearest' })
        }
      }
    }, [effectiveHighlightedIndex])

    const handleContainerKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        handleClose(filters)
      }
    }

    // key handler for the inline chip search input
    const handleChipInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      // Autocomplete Tab selection
      if (enableAutosuggestion && event.key === 'Tab') {
        if (suggestedOption) {
          event.preventDefault()
          event.stopPropagation()
          handleOptionSelect(suggestedOption)
          return
        }
      }

      // SEARCH_FILTER_ID chip editing — no dropdown is open, just commit/cancel text
      if (editingSearchChipId && !dropdownParentId) {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.stopPropagation()
          handleSearchChipCommit()
        }
        return
      }

      // Value-panel mode — dropdown is open; drive it from the chip input
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        event.stopPropagation()
        const items = getDropdownItems()
        if (items.length > 0) {
          setHighlightedOptionIndex((prev) => {
            const currentIdx = prev ?? (search ? 0 : -1)
            return Math.min(currentIdx + 1, items.length - 1)
          })
        }
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        event.stopPropagation()
        setHighlightedOptionIndex((prev) => (prev === null || prev === 0 ? null : prev - 1))
        return
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        event.stopPropagation()
        const isCmdCtrl = event.metaKey || event.ctrlKey
        if (isCmdCtrl) {
          // force add as custom value if there is search text, or just confirm and close
          const committed = dropdownApiRef.current?.commitSearch()
          if (!committed) {
            handleConfirmAndClose?.(filters)
          }
        } else {
          const items = getDropdownItems()
          const idx = effectiveHighlightedIndex
          if (idx !== null && items[idx]) {
            items[idx].click()
          } else {
            const firstNonSearch = items.find((li) => li.id !== 'search') as HTMLElement | null
            if (firstNonSearch) firstNonSearch.click()
            else dropdownApiRef.current?.commitSearch()
          }
        }
      }

      if (event.key === 'Backspace' && !search) {
        event.preventDefault()
        event.stopPropagation()
        // remove last value from the current filter
        const filter = filters.find((f) => f.id === editingSearchChipId)
        if (filter && filter.values && filter.values.length > 0) {
          const updatedValues = filter.values.slice(0, -1)
          const updatedFilters = filters.map((f) =>
            f.id === editingSearchChipId ? { ...f, values: updatedValues } : f,
          )
          onChange(updatedFilters)
        } else {
          // no values left, remove the entire filter
          handleRemoveFilter(filter?.id || '')
          // refocus the main search input after removing the filter
          setTimeout(() => searchInputRef.current?.focus(), 10)
        }
      }
    }

    // inline search input: open the dropdown if needed, then delegate
    // selection/navigation (Enter, ArrowDown, custom value) to the dropdown
    const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      const isCmdCtrl = event.metaKey || event.ctrlKey

      if (event.key === 'Backspace' && !search && filters.length > 0) {
        handleRemoveFilter(filters[filters.length - 1].id)
        return
      }

      // Autocomplete Tab selection
      if (enableAutosuggestion && event.key === 'Tab') {
        if (suggestedOption) {
          event.preventDefault()
          event.stopPropagation()
          handleOptionSelect(suggestedOption)
          return
        }
      }

      if (!dropdownOptions) {
        if (event.key === 'Enter' || event.key === 'ArrowDown') {
          event.preventDefault()

          if (isCmdCtrl && event.key === 'Enter') {
            handleClose(filters)
            return
          }

          openInitialOptions(undefined, { filters })
          return
        }
      } else {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          const items = getDropdownItems()
          if (items.length > 0) {
            setHighlightedOptionIndex((prev) => {
              const currentIdx = prev ?? (search ? 0 : -1)
              return Math.min(currentIdx + 1, items.length - 1)
            })
          }
          return
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          setHighlightedOptionIndex((prev) => (prev === null || prev === 0 ? null : prev - 1))
          return
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          if (isCmdCtrl) {
            if (enableGlobalSearch && search.trim()) {
              // force-add global search text filter even if options match
              const newId = buildFilterId(SEARCH_FILTER_ID)
              const newFilter: Filter = {
                id: newId,
                label: '',
                values: [{ id: search, label: search, parentId: newId }],
              }
              handleClose([...filters, newFilter])
              return
            } else {
              // nothing to add or global search not enabled, just submit
              handleClose(filters)
              return
            }
          }
          const items = getDropdownItems()
          const idx = effectiveHighlightedIndex
          if (idx !== null && items[idx]) {
            items[idx].click()
          } else {
            const firstNonSearch = items.find((li) => li.id !== 'search') as HTMLElement | null
            if (firstNonSearch) firstNonSearch.click()
            else dropdownApiRef.current?.commitSearch()
          }
        }
      }
    }

    const handleSearchBarKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      // the inline input owns its own keys (typing, caret moves) — don't hijack them
      if ((event.target as HTMLElement).tagName === 'INPUT') return
      // open on enter or space
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        openOptions(options, null)
      }
      // focus next item on arrow right / left
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        event.stopPropagation()
        const target = event.target as HTMLElement
        let next = target.nextElementSibling as HTMLElement | null
        while (next && !next.classList.contains('search-filter-item')) {
          next = next.nextElementSibling as HTMLElement | null
          if (next === null) break // Safeguard to prevent infinite loop
        }

        let prev = target.previousElementSibling as HTMLElement | null
        while (prev && !prev.classList.contains('search-filter-item')) {
          prev = prev.previousElementSibling as HTMLElement | null
          if (prev === null) break // Safeguard to prevent infinite loop
        }
        if (event.key === 'ArrowRight') {
          next?.focus()
        } else {
          prev?.focus()
        }
      }
    }

    // focus a different filter to edit
    const handleSwitchFilterFocus = (direction: 'left' | 'right') => {
      // get current filter from dropdownParentId
      const filterIndex = filters.findIndex((filter) => filter.id === dropdownParentId)
      // get next filter
      const nextFilter = filters[filterIndex + (direction === 'right' ? 1 : -1)]
      if (!nextFilter) return

      // open options for the next filter
      handleEditFilter(nextFilter.id)
    }

    const handleConfirmAndClose: SearchFilterDropdownProps['onConfirmAndClose'] = (
      filters,
      config,
    ) => {
      if (config?.restart) {
        // update filters
        onChange(collapseGlobalSearch(filters))
        // clear chip editing state before going back to root
        stopChipEditing()
        // go back to the group menu when this filter belongs to one
        const previousFilterId = config.previous || dropdownParentId || ''
        openOptionsAfterFilter(previousFilterId, filters)

        if (config.previous) {
          // find the filter element by the id and focus it
          // @ts-ignore
          setTimeout(() => document.getElementById(config.previous)?.focus(), 50)
        }
      } else {
        // close the dropdown
        handleClose(filters)
      }
    }

    const handleOpenFilter = (optionId: string, valueIds?: string[]) => {
      const option = options.find((o) => o.id === optionId)
      if (!option) return

      const existing = filters.find((f) => getFilterFromId(f.id) === optionId)
      if (valueIds?.length) {
        const selectedValues = valueIds
          .map((valueId) => option.values?.find((value) => value.id === valueId))
          .filter((value): value is NonNullable<typeof value> => !!value)

        if (!selectedValues.length) return

        const updatedFilter = createFilterState(existing || option, {
          id: existing?.id || buildFilterId(optionId),
          values: selectedValues,
        })
        const updatedFilters = existing
          ? filters.map((filter) => (filter.id === existing.id ? updatedFilter : filter))
          : [...filters, updatedFilter]

        handleClose(updatedFilters)
        return
      }

      if (existing) {
        handleEditFilter(existing.id)
        return
      }
      handleOptionSelect(option)
    }

    // Expose methods via ref
    useImperativeHandle(
      ref,
      () => ({
        open: () => {
          // Open the initial options if not already open
          if (!dropdownOptions?.length) {
            openInitialOptions(undefined, { filters })
          }
        },
        close: () => {
          closeOptions()
        },
        // shortcut: behave like picking this option from the dropdown — open an
        // existing filter for editing, or add it and open its values
        openFilter: (optionId: string) => {
          handleOpenFilter(optionId)
        },
        getContainerElement: () => containerRef.current,
        getFiltersBarElement: () => filtersBarRef.current,
      }),
      [dropdownOptions, filters, options, openInitialOptions, closeOptions],
    )

    return (
      <Styled.Container
        onKeyDown={handleContainerKeyDown}
        ref={containerRef}
        {...props}
        className={clsx('search-filter', props.className, { compact })}
      >
        {dropdownOptions && (
          <Styled.Backdrop
            onClick={() => {
              // clicking outside while typing a custom search stores it instead of discarding
              if (!dropdownApiRef.current?.commitSearch()) handleClose(filters)
            }}
          />
        )}
        <Styled.BarRow className="search-bar-row">
          <Styled.SearchBar
            onClick={(e) => {
              searchInputRef.current?.focus()
              openInitialOptions(e, { filters })
            }}
            onKeyDown={handleSearchBarKeyDown}
            ref={filtersBarRef}
            {...pt.searchBar}
            className={clsx('search-bar', pt.searchBar?.className)}
          >
            <Icon icon="search" className="search" />
            {!!filters.length && (
              <Styled.SearchBarFilters ref={filtersRef} className="filter-values">
                {filters.map((filter, index) => {
                  const filterName = getFilterFromId(filter.id)
                  const option = options.find((o) => o.id === filterName)
                  const tooltipLabel =
                    option?.tooltip ||
                    (option?.group ? getGroupFieldLabel(option.label) : filter.label)
                  const displayValues = getDisplayValues(filter, option)
                  const tooltipValues = displayValues?.map((value) => value.label).join(', ')
                  const tooltip = `${filter.inverted ? 'not ' : ''}${tooltipLabel}${
                    tooltipValues ? `: ${tooltipValues}` : ''
                  }`

                  return (
                    <SearchFilterItem
                      key={filter.id + index}
                      id={filter.id}
                      label={filter.label}
                      inverted={filter.inverted}
                      operator={filter.operator}
                      values={displayValues}
                      icon={filter.icon}
                      isCustom={filter.isCustom}
                      index={index}
                      isEditing={dropdownParentId === filter.id}
                      isDisabled={disabledFilters?.includes(filterName)}
                      isReadonly={filter.isReadonly}
                      isCompact={showIconsOnly || compact}
                      isSearch={filterName === SEARCH_FILTER_ID}
                      tooltip={tooltip}
                      valueOverride={option?.value}
                      isInlineEditing={editingSearchChipId === filter.id}
                      rootOperator={rootOperator}
                      operatorChangeable={option?.operatorChangeable}
                      onOperatorChange={handleToggleFilterOperator}
                      onRootOperatorChange={
                        !!onRootOperatorChange ? handleRootOperatorChange : undefined
                      }
                      inlineSuggestion={
                        editingSearchChipId === filter.id ? inlineSuggestion : undefined
                      }
                      searchInputRef={editingSearchChipId === filter.id ? chipSearchRef : undefined}
                      search={{
                        value: search,
                        onChange: (e) => updateSearch(e.target.value),
                        onKeyDown: handleChipInputKeyDown,
                      }}
                      onEdit={handleEditFilter}
                      onRemove={handleRemoveFilter}
                      onInvert={handleInvertFilter}
                      {...pt.item}
                    />
                  )
                })}
              </Styled.SearchBarFilters>
            )}
            {(!dropdownParentId || isGroupMenu) && !editingSearchChipId && (
              <Styled.SearchInputWrapper>
                {inlineSuggestion &&
                  search &&
                  inlineSuggestion.toLowerCase().startsWith(search.toLowerCase()) && (
                    <span className="autocomplete-suggestion">
                      <span className="invisible-text">{search}</span>
                      {inlineSuggestion.slice(search.length)}
                    </span>
                  )}
                <Styled.SearchInput
                  ref={searchInputRef}
                  className="search-bar-input"
                  value={search}
                  placeholder={filters.length ? '' : getEmptyPlaceholder(enableGlobalSearch)}
                  onChange={(e) => {
                    const val = e.target.value
                    updateSearch(val)
                    if (val && !dropdownOptions) openInitialOptions(undefined, { filters })
                  }}
                  onKeyDown={handleInputKeyDown}
                />
              </Styled.SearchInputWrapper>
            )}
          </Styled.SearchBar>
          {!!quickActions?.length && (
            <Styled.QuickActions className="quick-actions">
              {quickActions.map((action) => {
                const actionId = typeof action === 'string' ? action : action.id
                const option = options.find((candidate) => candidate.id === actionId)
                const icon = typeof action === 'string' ? option?.icon : action.icon ?? option?.icon
                const label = typeof action === 'string' ? undefined : action.label
                const tooltip =
                  typeof action === 'string' ? option?.label : action.tooltip ?? option?.label

                return (
                  <Styled.FilterButton
                    key={actionId}
                    icon={icon as IconType}
                    label={label}
                    selected={typeof action === 'string' ? undefined : action.active}
                    className="quick-action"
                    data-tooltip={tooltip}
                    data-tooltip-delay={0}
                    onClick={() => {
                      handleOpenFilter(
                        actionId,
                        typeof action === 'string' ? undefined : action.values,
                      )
                      onQuickAction?.(actionId)
                    }}
                  />
                )
              })}
            </Styled.QuickActions>
          )}
        </Styled.BarRow>
        {allOptions && (
          <SearchFilterDropdown
            options={allOptions}
            values={filters}
            parentId={dropdownParentId}
            parentLabel={parentOption?.label}
            parentBreadcrumbs={parentBreadcrumbs}
            isCustomAllowed={
              !!parentOption?.allowsCustomValues || (!parentOption && !!enableGlobalSearch)
            }
            valuesStatus={parentOption ? lazyValues[parentOption.id]?.status : undefined}
            valuesError={parentOption ? lazyValues[parentOption.id]?.error : undefined}
            isHasValueAllowed={!!parentOption?.allowHasValue}
            isNoValueAllowed={!!parentOption?.allowNoValue}
            isInvertedAllowed={!!parentOption?.allowExcludes}
            operatorChangeable={!!parentOption?.operatorChangeable}
            preserveOrderFields={preserveOrderFields}
            onSelect={handleOptionSelect}
            onInvert={handleInvertFilter}
            onOperatorChange={handleFilterOperatorChange}
            onConfirmAndClose={handleConfirmAndClose}
            onSwitchFilter={handleSwitchFilterFocus}
            search={search}
            searchInputRef={searchInputRef}
            listRef={dropdownRef}
            ref={dropdownApiRef}
            highlightedIndex={effectiveHighlightedIndex}
            {...pt.dropdown}
          />
        )}
      </Styled.Container>
    )
  },
)

const getEmptyPlaceholder = (enableGlobalSearch: boolean) => {
  return enableGlobalSearch ? 'Search and filter' : 'Filter'
}

// get all the top level fields, combining grouped fields into synthetic menu items
const getShownRootOptions = (
  options: Option[],
  groupDefinitions: SearchFilterGroupOption[],
  disabledFilters: string[] = [],
): Option[] => {
  const availableOptions = options.filter((option) => !disabledFilters.includes(option.id))

  const groupedOptions = new Map<string, Option[]>()
  const rootEntries: Array<{ option: Option } | { group: string }> = []

  for (const option of availableOptions) {
    if (!option.group) {
      rootEntries.push({ option })
      continue
    }

    const groupName = getGroupName(option.group)
    if (!groupedOptions.has(groupName)) {
      groupedOptions.set(groupName, [])
      // Add the synthetic group where its first option appears in the source list.
      rootEntries.push({ group: groupName })
    }
    groupedOptions.get(groupName)?.push(option)
  }

  const groupOptionsByName = new Map<string, Option>()
  for (const [group, groupItems] of groupedOptions) {
    const groupDefinition = groupDefinitions.find((option) => option.name === group)
    const groupPresentation = getGroupPresentation(groupItems[0].group)
    const groupConfig = groupDefinition || groupPresentation
    const showGroupLabel = groupDefinition?.showGroupLabel ?? true
    const formattedGroupItems = groupItems.map((option) => {
      const groupPresentation =
        getGroupPresentation(option.group) ||
        (groupDefinition
          ? {
              name: groupDefinition.name,
              label: getGroupedOptionLabel(option.label, groupDefinition.label, showGroupLabel),
              icon: groupDefinition.icon,
              color: groupDefinition.color,
            }
          : undefined)
      return {
        ...option,
        group: groupPresentation
          ? {
              ...groupPresentation,
              label: getGroupedOptionLabel(option.label, groupDefinition?.label, showGroupLabel),
            }
          : option.group,
        // Keep the source label for search results; group presentation is local to this menu.
        searchLabel: option.label,
      }
    })

    groupOptionsByName.set(group, {
      id: getGroupMenuId(group),
      label: groupConfig?.label || group,
      icon: groupConfig?.icon,
      color: groupConfig?.color,
      values: [],
      groupItems: formattedGroupItems,
      isGroup: true,
    })
  }

  return rootEntries.map((entry) =>
    'option' in entry ? entry.option : groupOptionsByName.get(entry.group)!,
  )
}

const getGroupedOptionLabel = (
  optionLabel: string,
  groupLabel: string | undefined,
  showGroupLabel: boolean,
) => {
  const separatorIndex = optionLabel.lastIndexOf(' - ')
  if (separatorIndex === -1) return optionLabel

  const fieldLabel = optionLabel.slice(0, separatorIndex)
  const scopeLabel = optionLabel.slice(separatorIndex + 3)
  return showGroupLabel ? `${scopeLabel} ${groupLabel || fieldLabel}` : scopeLabel
}

const getGroupFieldLabel = (optionLabel: string) => {
  const separatorIndex = optionLabel.lastIndexOf(' - ')
  return separatorIndex === -1 ? optionLabel : optionLabel.slice(separatorIndex + 3)
}

const getGroupName = (group: Option['group']) =>
  typeof group === 'string' ? group : group?.name || ''

const getGroupPresentation = (group: Option['group']) =>
  typeof group === 'object' ? group : undefined

const findOption = (options: Option[], optionId?: string | null): Option | undefined => {
  if (!optionId) return undefined

  for (const option of options) {
    if (option.id === optionId) return option
    const nestedOption = option.groupItems?.find((groupItem) => groupItem.id === optionId)
    if (nestedOption) return nestedOption
  }

  return undefined
}

const mergeOptionsWithFilterValues = (filter: Filter, options: Option[]): Option[] => {
  const filterName = getFilterFromId(filter.id)
  const filterOptions = options.find((option) => option.id === filterName)?.values || []

  const mergedOptions = [...filterOptions]

  filter.values?.forEach((value) => {
    if (value.id === 'hasValue' || value.id === 'noValue') return
    if (!mergedOptions.some((option) => option.id === value.id)) {
      mergedOptions.push(value)
    }
  })

  return mergedOptions
}

// Only filter fields are kept: option-only data (loadValues, loaded values, React content) must not leak into filters
const createFilterState = (option: Option | Filter, overrides: Partial<Filter> = {}): Filter => ({
  id: option.id,
  label: option.label,
  type: option.type,
  inverted: option.inverted,
  operator: option.operator,
  icon: option.icon,
  img: option.img,
  values: option.values,
  isCustom: option.isCustom,
  isReadonly: option.isReadonly,
  singleSelect: option.singleSelect,
  fieldType: option.fieldType,
  ...overrides,
})
