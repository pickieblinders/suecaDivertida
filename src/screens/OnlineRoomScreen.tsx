import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { teamOf } from '../engine';
import { useOnlineRoom } from '../state/OnlineGameController';

export function OnlineRoomScreen() {
  const { t } = useTranslation();
  const { room, you, status, addBot, startMatch, leaveRoom, error, clearError, swapSeat, shuffleSeats, removeSeat } = useOnlineRoom();
  if (!room) return null;

  const isHost = you === room.hostPlayerId;
  const filledSeats = room.seats.filter((s) => s.name !== null).length;
  const canStart = isHost && filledSeats === 4;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={leaveRoom} hitSlop={8}>
          <Text style={styles.backButton}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Sala de Espera</Text>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.codeBox}>
        <Text style={styles.codeLabel}>Código da sala</Text>
        <Text style={styles.code}>{room.roomCode}</Text>
        <Text style={styles.codeHint}>Partilha este código para os teus amigos entrarem</Text>
      </View>

      {error && (
        <Pressable onPress={clearError} style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </Pressable>
      )}

      {status !== 'connected' && (
        <View style={styles.reconnectBox}>
          <Text style={styles.reconnectText}>{t('online.reconnecting')}</Text>
        </View>
      )}

      <View style={styles.seats}>
        {room.seats.map((seat) => {
          const canMoveHere = you !== null && seat.playerId !== you && (seat.name === null || seat.isBot);
          const isHost = you === room.hostPlayerId;
          const canRemove = isHost && seat.name !== null && seat.playerId !== you && (seat.isBot || !seat.connected);
          return (
            <View key={seat.playerId} style={styles.seatRow}>
              <View style={[styles.seatDot, seat.name && styles.seatDotFilled]} />
              <View style={styles.seatInfo}>
                <Text style={styles.teamLabel}>{teamOf(seat.playerId) === 0 ? t('online.teamA') : t('online.teamB')}</Text>
                <Text style={styles.seatText}>
                  {seat.name ? seat.name : 'Lugar vazio'}
                  {seat.playerId === room.hostPlayerId ? ' (anfitrião)' : ''}
                  {seat.isBot ? ' 🤖' : ''}
                  {seat.name && !seat.connected ? ' (desligado)' : ''}
                  {seat.playerId === you ? ' — tu' : ''}
                </Text>
              </View>
              {canMoveHere && (
                <Pressable style={styles.moveButton} onPress={() => swapSeat(seat.playerId)}>
                  <Text style={styles.moveButtonText}>{t('online.moveHere')}</Text>
                </Pressable>
              )}
              {canRemove && (
                <Pressable style={styles.removeButton} onPress={() => removeSeat(seat.playerId)}>
                  <Text style={styles.removeButtonText}>{t('online.removeSeat')}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>

      {isHost && (
        <View style={styles.hostControls}>
          <Pressable style={styles.secondaryButton} onPress={shuffleSeats}>
            <Text style={styles.secondaryButtonText}>{t('online.shuffleSeats')}</Text>
          </Pressable>
          <Pressable
            style={[styles.secondaryButton, filledSeats >= 4 && styles.disabled]}
            disabled={filledSeats >= 4}
            onPress={addBot}
          >
            <Text style={styles.secondaryButtonText}>Adicionar bot</Text>
          </Pressable>
          <Pressable style={[styles.primaryButton, !canStart && styles.disabled]} disabled={!canStart} onPress={startMatch}>
            <Text style={styles.primaryButtonText}>Começar jogo</Text>
          </Pressable>
        </View>
      )}
      {!isHost && <Text style={styles.waiting}>A aguardar que o anfitrião comece o jogo...</Text>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f3324', padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backButton: { color: '#fff', fontSize: 30, fontWeight: '300', width: 32 },
  title: { color: '#f4c542', fontSize: 18, fontWeight: '800' },
  codeBox: { alignItems: 'center', backgroundColor: '#ffffff10', borderRadius: 16, padding: 20, marginBottom: 16 },
  codeLabel: { color: '#cfcfcf', fontSize: 12 },
  code: { color: '#f4c542', fontSize: 40, fontWeight: '900', letterSpacing: 6, marginVertical: 6 },
  codeHint: { color: '#cfcfcf', fontSize: 12, textAlign: 'center' },
  errorBox: { backgroundColor: '#5a1f1f', borderRadius: 10, padding: 10, marginBottom: 16 },
  errorText: { color: '#ffb4b4', textAlign: 'center' },
  seats: { gap: 10, marginBottom: 20 },
  seatRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff10', borderRadius: 10, padding: 12 },
  seatDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#666', marginRight: 10 },
  seatDotFilled: { backgroundColor: '#4caf7d' },
  seatInfo: { flex: 1 },
  teamLabel: { color: '#f4c542', fontSize: 11, fontWeight: '700', marginBottom: 2 },
  seatText: { color: '#fff', fontSize: 14 },
  moveButton: { backgroundColor: '#ffffff14', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  moveButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  removeButton: { backgroundColor: '#5a1f1f', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginLeft: 6 },
  removeButtonText: { color: '#ffb4b4', fontSize: 12, fontWeight: '700' },
  reconnectBox: { backgroundColor: '#5a4a1f', borderRadius: 10, padding: 10, marginBottom: 16 },
  reconnectText: { color: '#f4c542', textAlign: 'center', fontWeight: '700' },
  hostControls: { gap: 10 },
  primaryButton: { backgroundColor: '#f4c542', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  primaryButtonText: { color: '#1a1a1a', fontWeight: '800' },
  secondaryButton: { backgroundColor: '#ffffff14', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  secondaryButtonText: { color: '#fff', fontWeight: '700' },
  disabled: { opacity: 0.4 },
  waiting: { color: '#cfcfcf', textAlign: 'center', marginTop: 10, fontStyle: 'italic' },
});
