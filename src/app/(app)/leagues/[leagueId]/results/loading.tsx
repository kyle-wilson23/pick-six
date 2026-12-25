import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";

import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

function ResultsRowSkeleton() {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1.5}
      sx={{
        py: 1,
        borderBottom: "1px solid",
        borderColor: "divider",
      }}
    >
      <Skeleton variant="text" width="35%" height={24} sx={{ flexGrow: 1 }} />
      <Skeleton variant="text" width="25%" height={24} />
      <Skeleton variant="text" width={56} height={24} />
      <Skeleton variant="text" width={48} height={24} />
      <Skeleton variant="text" width={36} height={24} />
    </Stack>
  );
}

export default function ResultsLoading() {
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
      aria-label="Loading league results"
    >
      <Skeleton variant="text" width={200} height={40} />
      <Stack spacing={1}>
        <Skeleton variant="text" width={80} height={32} />
        <Stack spacing={0}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={1.5}
            sx={{ py: 1, borderBottom: "1px solid", borderColor: "divider" }}
          >
            <Skeleton variant="text" width="35%" height={20} sx={{ flexGrow: 1 }} />
            <Skeleton variant="text" width="25%" height={20} />
            <Skeleton variant="text" width={56} height={20} />
            <Skeleton variant="text" width={48} height={20} />
            <Skeleton variant="text" width={36} height={20} />
          </Stack>
          <ResultsRowSkeleton />
          <ResultsRowSkeleton />
          <ResultsRowSkeleton />
          <ResultsRowSkeleton />
          <ResultsRowSkeleton />
          <ResultsRowSkeleton />
        </Stack>
      </Stack>
    </Stack>
  );
}
