import { StyleSheet } from 'react-native';

export const sharedStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#000000aa',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#1b3d2f',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: '#ffffff22',
  },
  title: {
    color: '#f4c542',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  body: {
    color: '#e8e8e8',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 4,
  },
  primaryButton: {
    backgroundColor: '#f4c542',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  primaryButtonText: {
    color: '#1a1a1a',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: '#ffffff14',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  disabledButton: {
    opacity: 0.4,
  },
});
