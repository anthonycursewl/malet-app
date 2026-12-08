import ModalOptions from "@/components/shared/ModalOptions";
import TextMalet from "@/components/TextMalet/TextMalet";
import { Account } from "@/shared/entities/Account";
import IconAt from "@/svgs/dashboard/IconAt";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";

interface Props {
  visible: boolean;
  onClose: () => void;
  accounts: Account[];
  selectedAccountId?: string;
  onSelectAccount: (account: Account) => void;
}

export default function AccountSelectorModal({
  visible,
  onClose,
  accounts,
  selectedAccountId,
  onSelectAccount,
}: Props) {
  const renderAccountItem = ({ item }: { item: Account }) => {
    const isSelected = item.id === selectedAccountId;

    return (
      <TouchableOpacity
        style={[styles.accountItem, isSelected && styles.selectedAccountItem]}
        onPress={() => {
          onSelectAccount(item);
          onClose();
        }}
      >
        <TextMalet
          style={[
            styles.accountName,
            isSelected ? styles.selectedAccountName : undefined,
          ]}
        >
          {item.name}
        </TextMalet>
        {isSelected && <TextMalet style={styles.checkMark}>✓</TextMalet>}
      </TouchableOpacity>
    );
  };

  return (
    <ModalOptions visible={visible} onClose={onClose} heightRatio={0.6}>
      <View style={styles.content}>
        <View style={styles.header}>
          <IconAt style={styles.headerIcon} />
          <TextMalet style={styles.modalTitle}>Seleccionar Cuenta</TextMalet>
        </View>

        <FlatList
          data={accounts}
          renderItem={renderAccountItem}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />

        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <TextMalet style={styles.closeButtonText}>Cerrar</TextMalet>
        </TouchableOpacity>
      </View>
    </ModalOptions>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingTop: 4,
    paddingBottom: 8,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  headerIcon: {
    width: 20,
    height: 20,
  },
  modalTitle: {
    fontSize: 18,
    textAlign: 'center',
    color: '#1f2937',
  },
  listContent: {
    gap: 12,
    paddingBottom: 4,
  },
  accountItem: {
    paddingVertical: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    paddingHorizontal: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedAccountItem: {
    backgroundColor: '#eef2ff',
    borderRadius: 20,
    paddingHorizontal: 10,
  },
  accountName: {
    fontSize: 16,
    color: '#374151',
  },
  selectedAccountName: {
    color: '#4f46e5',
    fontWeight: 'bold',
    borderRadius: 20,
    paddingHorizontal: 12,
  },
  checkMark: {
    fontSize: 18,
    color: '#4f46e5',
  },
  closeButton: {
    marginTop: 14,
    padding: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
});
