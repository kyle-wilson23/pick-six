import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";

import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

export default function LeagueHomeLoading() {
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
      aria-label="Loading league"
    >
      <Skeleton variant="text" width={240} height={40} />
      <Skeleton variant="rounded" height={160} />
    </Stack>
  );
}
