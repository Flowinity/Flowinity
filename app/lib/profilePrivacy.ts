import type { Stats } from "@app/classes/graphql/core/core"
import type {
  ProfileLayout,
  ProfileLayoutComponent
} from "@app/classes/graphql/user/profileLayout"
import type { ThemeEngine } from "@app/classes/graphql/user/themeEngine"

export function visibleProfileTheme(engine: ThemeEngine | null) {
  if (engine?.showOnProfile !== true) return null
  const { theme, fluidGradient, gradientOffset, version, baseTheme } = engine
  return {
    theme,
    fluidGradient,
    gradientOffset,
    version,
    baseTheme,
    showOnProfile: true
  }
}

function publicRows(rows: ProfileLayoutComponent[]): ProfileLayoutComponent[] {
  return rows
    .filter((row) => !row.props?.friendsOnly)
    .map((row) => {
      const props = row.props
      if (!props?.children) return row
      return {
        ...row,
        props: { ...props, children: publicRows(props.children) }
      }
    })
}

export function visibleProfileLayout(profile: ProfileLayout, trusted: boolean) {
  if (!profile?.layout?.columns || trusted) return profile
  return {
    ...profile,
    layout: {
      columns: profile.layout.columns.map((column) => ({
        rows: publicRows(column.rows)
      }))
    }
  }
}

function hasPublicStatistics(rows: ProfileLayoutComponent[]): boolean {
  return rows.some(({ name, props }) => {
    if (props?.friendsOnly) return false
    if (name === "core-statistics") return props?.friendsOnly === false
    return !!props?.children && hasPublicStatistics(props.children)
  })
}

export function visibleProfileStats(
  stats: Stats,
  profile: ProfileLayout | null,
  trusted: boolean
): Stats {
  if (
    trusted ||
    profile?.layout?.columns?.some(({ rows }) => hasPublicStatistics(rows))
  ) {
    return stats
  }
  return {
    ...stats,
    hours: null,
    uploadGraph: null,
    messageGraph: null,
    pulseGraph: null
  }
}
