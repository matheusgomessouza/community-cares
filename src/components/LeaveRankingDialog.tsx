import { useState } from "react";
import { Alert } from "react-native";

import { Button } from "@components/ui/Button";
import { Dialog } from "@components/ui/Dialog";
import { useI18n } from "@i18n/index";
import * as Services from "@services/index";
import { SessionExpiredError } from "@services/session";

interface LeaveRankingDialogProps {
  visible: boolean;
  onClose: () => void;
  onLeft: () => void;
  onExpired: () => void;
}

export function LeaveRankingDialog({ visible, onClose, onLeft, onExpired }: LeaveRankingDialogProps) {
  const { t } = useI18n();
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    try {
      await Services.CommunityCaresService.putRankingConsent(false);
      onClose();
      onLeft();
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        onClose();
        onExpired();
        return;
      }
      Alert.alert(t("ranking.leaveFailedTitle"), t("ranking.actionFailedBody"));
    } finally {
      setLeaving(false);
    }
  }

  return (
    <Dialog
      testID="leave-ranking"
      tone="warning"
      visible={visible}
      title={t("leave.title")}
      body={t("leave.body")}
      onRequestClose={() => !leaving && onClose()}
      actions={
        <>
          <Button
            label={leaving ? t("leave.leaving") : t("ranking.leave")}
            loading={leaving}
            onPress={leave}
          />
          <Button variant="ghost" label={t("common.cancel")} disabled={leaving} onPress={onClose} />
        </>
      }
    />
  );
}
