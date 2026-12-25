import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";

import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

export default function LeagueSettingsLoading() {
  return (
    <Stack
      component="main"
      id="main-content"
      tabIndex={-1}
      spacing={3}
      sx={{
        ...skipTargetMainSx,
        ...appContentWidthSx,
        px: 2,
        py: 4,
      }}
      aria-busy="true"
      aria-label="Loading league settings"
    >
      <Skeleton variant="text" width={220} height={40} />
      <Stack spacing={1}>
        <Skeleton variant="text" width={96} height={20} />
        <Skeleton variant="text" width={180} height={28} />
      </Stack>
    </Stack>
  );
}
