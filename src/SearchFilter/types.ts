export type FilterValuePt = {
  style?: {
    color?: string
  }
}

export type SearchFilterDropdownOption = {
  icon?: string | null
  label?: string
  color?: string | null
}

export type FilterValue = {
  id: string
  label: string
  img?: string | null
  icon?: string | null
  color?: string | null
  isCustom?: boolean
  filled?: boolean // a coloured value filled with its colour (e.g. a status) instead of tinted
  parentId?: string | null
  searchTerms?: string[] // extra text the value is found by when searching, never shown
  pt?: FilterValuePt
}

export type FilterOperator = 'AND' | 'OR'

export type SearchFilterGroupOption = {
  name: string
  label: string
  icon?: string | null
  color?: string | null
  showGroupLabel?: boolean
}

export type Filter = {
  id: string
  type?:
    | 'string'
    | 'integer'
    | 'float'
    | 'boolean'
    | 'datetime'
    | 'list_of_strings'
    | 'list_of_integers'
    | 'list_of_any'
    | 'list_of_submodels'
    | 'dict'
  label: string
  inverted?: boolean
  operator?: FilterOperator
  icon?: string | null
  img?: string | null
  values?: FilterValue[]
  isCustom?: boolean
  isReadonly?: boolean // can not be edited and only removed
  singleSelect?: boolean
  fieldType?: string
}

export interface Option extends Filter {
  group?: string | SearchFilterGroupOption // groups options under a shared root menu item
  tooltip?: string // tooltip shown for this filter option
  value?: SearchFilterDropdownOption // display override for selected filter values
  groupItems?: Option[] // internal options for a synthetic group menu item
  isGroup?: boolean
  allowNoValue?: boolean // allows the filter to have "no value"
  allowHasValue?: boolean // allows the filter to have "has a value"
  allowsCustomValues?: boolean // allows the filter to have custom values
  loadValues?: () => Promise<FilterValue[]> // fetched on open (and for active filters), merged into values; reject with an Error for a readable message
  loadValuesKey?: string // context the loaded values belong to (e.g. project name); when it changes, previously loaded values are dropped
  allowExcludes?: boolean // allows the filter to be inverted
  operatorChangeable?: boolean // allows the operator to be changed
  color?: string | null // color of the filter (not used for root options)
  filled?: boolean // a coloured value filled with its colour (e.g. a status) instead of tinted
  parentId?: string | null // parent filter id
  searchOnly?: boolean //  It will be shown when searching but hidden usually
  searchLabel?: string // label to be shown when searching
  searchTerms?: string[] // extra text the option is found by when searching, never shown
  contentBefore?: React.ReactNode // content to be shown before the filter
  contentAfter?: React.ReactNode // content to be shown after the filter
  pt?: FilterValuePt // pass-through styles for the filter value
  search?: SearchFilterDropdownOption // presentation override used only while searching
}
